"""Abyssal Harvest : sprites 2D rendus par Blender (testé avec 4.0.2).

Lancement, depuis la racine du jeu :
    blender -b -P tools/blender/generate_assets.py                    # les 15 sprites et le manifeste
    blender -b -P tools/blender/generate_assets.py -- shark mine      # seulement ces identifiants
    blender -b -P tools/blender/generate_assets.py -- --out /tmp/essai  # écrit ailleurs que dans assets/

Sorties : assets/sprites/<id>.png et assets/manifest.json (format décrit dans src/core/assets.js).
Un rendu partiel met à jour les entrées demandées et garde les autres.

Sans Blender : ne rien lancer. Le jeu fonctionne avec un manifeste vide
({"version": 1, "sprites": {}}) ou sans PNG, il dessine alors ses versions procédurales.

Méthode : chaque pièce est un contour dessiné à la main, gonflé en relief (équation de Poisson),
rendu en orthographique avec un matériau émissif à 3 tons (N·L → rampe constante). Une seconde
passe rend un numéro par pièce : l'encre est posée sur les frontières entre numéros, donc
d'épaisseur régulière. Moteur Cycles à 1 échantillon : pas de serveur X requis ; le lissage vient
de la réduction d'une image 4 fois plus grande, en alpha prémultiplié.

Repère : 1 unité = 1 px logique du jeu, x à droite, y en haut, origine au pivot du sprite.
Les pièces se recouvrent dans l'ordre où elles sont déclarées.
"""
import json
import math
import os
import re
import struct
import sys
import tempfile
import time
import zlib

import bpy
import numpy as np
from mathutils.geometry import delaunay_2d_cdt

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SS = 4            # suréchantillonnage
MARGIN = 0.04     # marge vide minimale par bord
LAYER = 100.0     # écart de profondeur entre deux pièces
THIN, BODY = 1.75, 3.0   # LINE.thin et LINE.body de theme.js
NEUTRAL, FREE = 254, 252  # numéros réservés : décor sans trait ; trait libre hors silhouette


# ------------------------------------------------------------------ Thème

def read_theme():
    """Lit les aplats '#rrggbb' de theme.js : theme['PROPS']['boat']['base']."""
    with open(os.path.join(ROOT, 'src', 'render', 'theme.js'), encoding='utf-8') as fh:
        text = re.sub(r'/\*.*?\*/', '', fh.read(), flags=re.S)
    theme = {}
    for name in ('LOOT', 'PROPS', 'CREATURES'):
        block = re.search(r'export const %s = freeze\(\{(.*?)\n\}\);' % name, text, re.S).group(1)
        theme[name] = {
            key: dict(re.findall(r"(\w+): '(#[0-9a-f]{6})'", body))
            for key, body in re.findall(r'(\w+): \{(.*?)\}', block, re.S)
        }
    return theme


THEME = read_theme()


def rgb(hexa):
    return tuple(int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5))


def linear(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def mix(a, b, t):
    return '#' + ''.join('%02x' % round(255 * (x + (y - x) * t)) for x, y in zip(rgb(a), rgb(b)))


def tones(shade, base, light=None, **options):
    """Palette à 3 tons. options : t1, t2 (seuils), bias (éclaircit), hatch (hachures dans l'ombre)."""
    return dict(shade=shade, base=base, light=light or mix(base, '#fff8e6', 0.4), **options)


def flat(color):
    return dict(shade=color, base=color, light=color)


# ------------------------------------------------------------------ Courbes

def curve(points, closed=True, step=0.6):
    """Catmull-Rom par les points donnés ; (x, y, 1) marque un angle vif."""
    pts = [np.array(p[:2], float) for p in points]
    sharp = [len(p) > 2 and bool(p[2]) for p in points]
    n = len(pts)
    out = []
    for i in range(n if closed else n - 1):
        p1, p2 = pts[i], pts[(i + 1) % n]
        first = sharp[i] or (not closed and i == 0)
        last = sharp[(i + 1) % n] or (not closed and i == n - 2)
        p0 = pts[i - 1]
        p3 = pts[(i + 2) % n]
        size = np.linalg.norm(p2 - p1)
        # Tangentes bornées par la longueur du segment : pas de boucle près d'un point serré.
        def tangent(a, b):
            d = b - a
            return d / (np.linalg.norm(d) + 1e-9) * size
        m1 = tangent(p0, p2) if not first else None
        m2 = tangent(p1, p3) if not last else None
        if m1 is None and m2 is None:
            m1 = m2 = p2 - p1
        elif m1 is None:
            m1 = 1.5 * (p2 - p1) - 0.5 * m2
        elif m2 is None:
            m2 = 1.5 * (p2 - p1) - 0.5 * m1
        count = max(1, int(math.ceil(size / step)))
        for k in range(count):
            t = k / count
            out.append((2 * t**3 - 3 * t**2 + 1) * p1 + (t**3 - 2 * t**2 + t) * m1
                       + (-2 * t**3 + 3 * t**2) * p2 + (t**3 - t**2) * m2)
    if not closed:
        out.append(pts[-1])
    return np.array(out)


def poly(points, step=0.6):
    return curve([(p[0], p[1], 1) for p in points], True, step)


def ellipse(cx, cy, rx, ry=None, angle=0.0, step=0.6, wobble=0.0, seed=1):
    ry = ry or rx
    n = max(14, int(2 * math.pi * max(rx, ry) / step))
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    k = 1 + wobble * (np.sin(2 * t + seed) + 0.6 * np.sin(3 * t + 2.3 * seed))
    x, y = rx * k * np.cos(t), ry * k * np.sin(t)
    a = math.radians(angle)
    return np.stack([cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)], 1)


def ribbon(points, width, taper=(0, 0), step=0.6, closed=False):
    """Contour fermé d'un trait. width : nombre, ou liste de largeurs réparties sur la longueur."""
    line = curve(points, closed, step)
    if closed:
        line = np.vstack([line, line[:1]])
    d = np.gradient(line, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    s /= s[-1]
    w = np.interp(s, np.linspace(0, 1, len(width)), width) if isinstance(width, (list, tuple)) else np.full(len(s), width)
    if taper[0]:
        w = w * np.clip(0.18 + 0.82 * np.sin(np.clip(s / taper[0], 0, 1) * math.pi / 2), 0, 1)
    if taper[1]:
        w = w * np.clip(0.18 + 0.82 * np.sin(np.clip((1 - s) / taper[1], 0, 1) * math.pi / 2), 0, 1)
    normal = np.stack([-d[:, 1], d[:, 0]], 1) * w[:, None] / 2

    def cap(center, direction, radius):
        a0 = math.atan2(direction[1], direction[0])
        a = a0 + np.linspace(math.pi / 2, -math.pi / 2, 7)[1:-1]
        return center + radius * np.stack([np.cos(a), np.sin(a)], 1)

    return np.vstack([line + normal, cap(line[-1], d[-1], w[-1] / 2),
                      (line - normal)[::-1], cap(line[0], -d[0], w[0] / 2)])


def move(outline, dx=0, dy=0, angle=0):
    a = math.radians(angle)
    x, y = np.asarray(outline, float).T
    return np.stack([x * math.cos(a) - y * math.sin(a) + dx, x * math.sin(a) + y * math.cos(a) + dy], 1)


def contains(outline, p):
    x, y = p[:, 0], p[:, 1]
    inside = np.zeros(len(p), bool)
    x1, y1 = outline[:, 0], outline[:, 1]
    x2, y2 = np.roll(x1, -1), np.roll(y1, -1)
    for a, b, c, d in zip(x1, y1, x2, y2):
        if b != d:
            inside ^= ((b > y) != (d > y)) & (x < (c - a) * (y - b) / (d - b) + a)
    return inside


# ------------------------------------------------------------------ Relief et maillage

def triangulate(outlines, spacing):
    """CDT du premier contour ; renvoie sommets, triangles et numéro de zone (0 = hors zone)."""
    verts, faces = [], []
    # Le CDT attend des contours dans le sens direct.
    outlines = [o if np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]) > 0 else o[::-1] for o in outlines]
    for o in outlines:
        faces.append(list(range(len(verts), len(verts) + len(o))))
        verts.extend(map(tuple, o))
    main = outlines[0]
    lo, hi = main.min(0), main.max(0)
    rng = np.random.default_rng(7)
    gx, gy = np.meshgrid(np.arange(lo[0], hi[0], spacing), np.arange(lo[1], hi[1], spacing * 0.87))
    gx = gx + (np.arange(gx.shape[0]) % 2)[:, None] * spacing / 2
    grid = np.stack([gx.ravel(), gy.ravel()], 1)
    grid = grid + rng.uniform(-0.12, 0.12, grid.shape) * spacing
    if len(grid):
        grid = grid[contains(main, grid)]
    if len(grid):
        every = np.vstack(outlines)
        gap = np.min(np.linalg.norm(grid[:, None] - every[None], axis=2), axis=1)
        grid = grid[gap > spacing * 0.55]
        verts.extend(map(tuple, grid))
    v, _, f, _, _, origin = delaunay_2d_cdt(verts, [], faces, 1, 1e-4)
    keep = [(t, o) for t, o in zip(f, origin) if 0 in o]
    v = np.array([tuple(p) for p in v])
    tri = np.array([t for t, _ in keep])
    zone = np.array([max(o) for _, o in keep])
    a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    tri[area < 0] = tri[area < 0][:, ::-1]
    ok = np.abs(area) > 1e-7
    return v, tri[ok], zone[ok]


def inflate(v, tri):
    """Hauteur sqrt(u), avec -Δu = 4 et u = 0 au bord : un cercle devient une demi-sphère."""
    n = len(v)
    lap, load = np.zeros((n, n)), np.zeros(n)
    p = v[tri]
    area = 0.5 * ((p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1])
                  - (p[:, 1, 1] - p[:, 0, 1]) * (p[:, 2, 0] - p[:, 0, 0]))
    edge = [p[:, 2] - p[:, 1], p[:, 0] - p[:, 2], p[:, 1] - p[:, 0]]
    for i in range(3):
        np.add.at(load, tri[:, i], 4 * area / 3)
        for j in range(3):
            np.add.at(lap, (tri[:, i], tri[:, j]), (edge[i] * edge[j]).sum(1) / (4 * area))
    pairs = np.sort(np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), axis=1)
    unique, count = np.unique(pairs, axis=0, return_counts=True)
    border = np.zeros(n, bool)
    border[unique[count == 1].ravel()] = True
    free = np.ones(n, bool)
    free[border] = False
    used = np.zeros(n, bool)
    used[tri.ravel()] = True
    free &= used
    u = np.zeros(n)
    if free.any():
        u[free] = np.linalg.solve(lap[np.ix_(free, free)], load[free])
    return np.sqrt(np.maximum(u, 0))


# ------------------------------------------------------------------ Matériaux

def emission_tree(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    emit = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(emit.outputs[0], out.inputs['Surface'])
    return mat, tree, emit


def flat_material(color):
    mat, _, emit = emission_tree('aplat')
    emit.inputs['Color'].default_value = (*map(linear, color), 1)
    return mat


def toon_material(pal, light, ink):
    """N·L, bord ondulé par un bruit fixe, puis rampe CONSTANT à 3 arrêts, en émission pure."""
    if pal['shade'] == pal['base'] == pal['light']:
        return flat_material(rgb(pal['base']))
    mat, tree, emit = emission_tree('toon')
    new, link = tree.nodes.new, tree.links.new

    def maths(op, a, b=None, c=None):
        node = new('ShaderNodeMath')
        node.operation = op
        for slot, value in zip(node.inputs, (a, b, c)):
            if value is None:
                continue
            if isinstance(value, (int, float)):
                slot.default_value = value
            else:
                link(value, slot)
        return node.outputs[0]

    geo = new('ShaderNodeNewGeometry')
    dot = new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = light
    link(geo.outputs['Normal'], dot.inputs[0])
    noise = new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = pal.get('grain', 0.16)
    noise.inputs['Detail'].default_value = 1.0
    link(geo.outputs['Position'], noise.inputs['Vector'])
    tone = maths('ADD', dot.outputs['Value'],
                 maths('MULTIPLY', maths('SUBTRACT', noise.outputs['Fac'], 0.5), pal.get('wobble', 0.22)))
    tone = maths('ADD', tone, pal.get('bias', 0.0))
    ramp = new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    stops = ramp.color_ramp.elements
    stops[0].position, stops[1].position = 0.0, pal.get('t1', 0.30)
    stops.new(pal.get('t2', 0.82))
    for stop, key in zip(stops, ('shade', 'base', 'light')):
        stop.color = (*map(linear, rgb(pal[key])), 1)
    link(tone, ramp.inputs[0])
    color = ramp.outputs[0]
    if pal.get('hatch'):
        # Trame à la plume : traits à 60°, dans l'ombre seulement.
        xyz = new('ShaderNodeSeparateXYZ')
        link(geo.outputs['Position'], xyz.inputs[0])
        across = maths('SUBTRACT', maths('MULTIPLY', xyz.outputs[0], math.sin(math.radians(60))),
                       maths('MULTIPLY', xyz.outputs[1], math.cos(math.radians(60))))
        gap = pal['hatch']
        line = maths('LESS_THAN', maths('FLOORED_MODULO', across, gap), 1.0)
        inside = maths('LESS_THAN', tone, pal.get('t1', 0.30) - 0.02)
        blend = new('ShaderNodeMix')
        blend.data_type = 'RGBA'
        link(maths('MULTIPLY', line, inside), blend.inputs['Factor'])
        link(color, blend.inputs[6])
        blend.inputs[7].default_value = (*map(linear, rgb(mix(pal['shade'], ink, 0.42))), 1)
        color = blend.outputs[2]
    link(color, emit.inputs['Color'])
    return mat


# ------------------------------------------------------------------ Atelier

class Studio:
    """Une scène pour un sprite. Les pièces s'empilent dans l'ordre des appels."""

    def __init__(self, width, ink, light=(-0.33, 0.82, 0.46)):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.width, self.ink = width, ink
        self.light = np.array(light) / np.linalg.norm(light)
        self.detail = max(0.35, width / 260)
        self.order, self.gid = 0, 0
        self.weights = {}
        self.cache = {}
        self.slots = []   # (objet, [matériau couleur], [numéro])

    def _material(self, pal):
        key = json.dumps(pal, sort_keys=True)
        if key not in self.cache:
            self.cache[key] = toon_material(pal, self.light, self.ink)
        return self.cache[key]

    def _mesh(self, v, z, tri, pals, zone, gids):
        mesh = bpy.data.meshes.new('piece')
        mesh.from_pydata(np.column_stack([v, z + self.order * LAYER]).tolist(), [], tri.tolist())
        mesh.polygons.foreach_set('use_smooth', [True] * len(tri))
        obj = bpy.data.objects.new('piece', mesh)
        bpy.context.scene.collection.objects.link(obj)
        for pal in pals:
            mesh.materials.append(self._material(pal))
        mesh.polygons.foreach_set('material_index', [int(i) for i in zone])
        mesh.update()
        self.slots.append((obj, [self._material(p) for p in pals], gids))
        self.order += 1

    def part(self, outline, pal, height=0.6, cap=None, zones=(), line=THIN, gid=None, tilt=(0, 0), bump=None):
        """Pièce en relief. zones = [(contour, palette, séparée par un trait ?)], découpées dans la pièce."""
        outline = np.asarray(outline, float)
        extent = outline.max(0) - outline.min(0)
        spacing = max(0.55 * self.detail, math.sqrt(extent[0] * extent[1] / 1500))
        v, tri, zone = triangulate([outline] + [np.asarray(z[0], float) for z in zones], spacing)
        z = inflate(v, tri) * height
        if cap:
            z = cap * np.tanh(z / cap)
        z = z + tilt[0] * v[:, 0] + tilt[1] * v[:, 1]
        if bump:
            z = z + bump(v[:, 0], v[:, 1])
        z = z - z.min()
        z *= min(1, 0.9 * LAYER / max(z.max(), 1e-6))
        # gid : reprendre le numéro d'une autre pièce supprime le trait entre les deux.
        if gid is None:
            self.gid += 1
            gid = self.gid
            self.weights[gid] = line
        gids = [gid]
        for _, _, separated in zones:
            if separated:
                self.gid += 1
                self.weights[self.gid] = line
                gids.append(self.gid)
            else:
                gids.append(gids[0])
        self._mesh(v, z, tri, [pal] + [z[1] for z in zones], zone, gids)
        return gid

    def decal(self, outline, color, gid=NEUTRAL):
        """Aplat posé sur la pièce précédente, sans contour propre."""
        v, tri, _ = triangulate([np.asarray(outline, float)], 1e3)
        self._mesh(v, np.zeros(len(v)), tri, [flat(color)], np.zeros(len(tri)), [gid])

    def stroke(self, points, width=THIN, color=None, taper=(0.35, 0.5), closed=False):
        """Trait de plume intérieur, effilé aux bouts."""
        self.decal(ribbon(points, width, taper, 0.6 * self.detail + 0.2, closed), color or self.ink)

    def rope(self, points, width=THIN, color=None):
        """Trait hors silhouette : il ne reçoit pas de contour."""
        self.decal(ribbon(points, width), color or self.ink, FREE)

    def tip(self, x, y, angle, length=4.6):
        """Pointe d'encre : garde un contour aigu là où l'arrondi du trait émousserait le danger."""
        r = self.outline * 0.62
        self.decal(move(poly([(-1, -r), (r * 0.35, -r * 0.95), (length, 0), (r * 0.35, r * 0.95), (-1, r)]), x, y, angle), self.ink, FREE)

    # -------------------------------------------------------------- Rendu

    def _shot(self, path, w, h, center):
        scene = bpy.context.scene
        if scene.camera is None:
            cam = bpy.data.cameras.new('cam')
            cam.type = 'ORTHO'
            cam.clip_end = 1e5
            obj = bpy.data.objects.new('cam', cam)
            scene.collection.objects.link(obj)
            scene.camera = obj
            cam.ortho_scale = self.width * max(1, h / w)
            obj.location = (center[0], center[1], LAYER * (self.order + 5))
            scene.render.engine = 'CYCLES'
            scene.cycles.device = 'CPU'
            scene.cycles.samples = 1
            scene.cycles.use_denoising = False
            scene.cycles.use_adaptive_sampling = False
            scene.cycles.max_bounces = 0
            scene.cycles.pixel_filter_type = 'BOX'
            scene.cycles.filter_width = 0.01
            scene.render.film_transparent = True
            scene.view_settings.view_transform = 'Standard'
            scene.view_settings.look = 'None'
            scene.view_settings.exposure = 0
            scene.view_settings.gamma = 1
            scene.render.dither_intensity = 0
            scene.render.image_settings.file_format = 'PNG'
            scene.render.image_settings.color_mode = 'RGBA'
            scene.render.image_settings.compression = 0
            scene.render.resolution_x, scene.render.resolution_y = w * SS, h * SS
            scene.render.resolution_percentage = 100
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(path)
        img.colorspace_settings.name = 'Non-Color'
        img.alpha_mode = 'CHANNEL_PACKED'
        px = np.empty(w * h * SS * SS * 4, np.float32)
        img.pixels.foreach_get(px)
        bpy.data.images.remove(img)
        return px.reshape(h * SS, w * SS, 4)[::-1]

    def render(self, w, h, pivot, tmp, rim=None):
        """Deux passes (couleur, numéros), encrage, réduction. Renvoie un tableau RGBA 0..1."""
        frame_h = self.width * h / w
        center = ((0.5 - pivot[0]) * self.width, (pivot[1] - 0.5) * frame_h)
        color = self._shot(os.path.join(tmp, 'color.png'), w, h, center)
        numbered = {}
        for obj, _, gids in self.slots:
            for i, gid in enumerate(gids):
                if gid not in numbered:
                    numbered[gid] = flat_material((gid / 255,) * 3)
                obj.data.materials[i] = numbered[gid]
        ids = self._shot(os.path.join(tmp, 'ids.png'), w, h, center)
        gid = np.where(ids[..., 3] > 0.5, np.rint(ids[..., 0] * 255), 0).astype(int)

        unit = w * SS / self.width   # pixels suréchantillonnés par px logique
        solid = (gid > 0) & (gid != FREE)
        line = self.outline * unit
        ink = dilate(solid, line * 0.62) & dilate(~solid, line * 0.38)
        for weight in set(self.weights.values()):
            ink |= dilate(self._edges(gid, weight), weight * unit / 2) & solid
        out = np.zeros((h * SS, w * SS, 4), np.float32)
        out[..., :3] = rgb(self.ink)
        if rim:
            halo = dilate(solid, line * 0.62 + rim[1] * unit)
            out[halo] = (*rgb(rim[0]), 1)
        drawn = gid > 0
        out[drawn] = np.concatenate([color[drawn][:, :3], np.ones((drawn.sum(), 1))], 1)
        out[ink] = (*rgb(self.ink), 1)
        out[..., :3] *= out[..., 3:]
        small = out.reshape(h, SS, w, SS, 4).mean((1, 3))
        a = small[..., 3:]
        small[..., :3] = np.where(a > 0, small[..., :3] / np.maximum(a, 1e-6), 0)
        return small

    outline = BODY

    def _edges(self, gid, weight):
        table = np.zeros(256)
        for key, value in self.weights.items():
            table[key] = value
        edge = np.zeros(gid.shape, bool)
        for a, b, sa, sb in ((gid[1:], gid[:-1], np.s_[1:, :], np.s_[:-1, :]),
                             (gid[:, 1:], gid[:, :-1], np.s_[:, 1:], np.s_[:, :-1])):
            hit = (a != b) & (a > 0) & (b > 0) & (a < FREE) & (b < FREE) & (table[np.maximum(a, b)] == weight)
            edge[sa] |= hit
            edge[sb] |= hit
        return edge


def dilate(mask, radius):
    """Dilatation par un disque : distances en ligne, puis balayage vertical."""
    h, w = mask.shape
    x = np.arange(w)
    left = np.maximum.accumulate(np.where(mask, x, -10**6), axis=1)
    right = np.minimum.accumulate(np.where(mask, x, 10**6)[:, ::-1], axis=1)[:, ::-1]
    gap = np.minimum(x - left, right - x)
    out = np.zeros_like(mask)
    for dy in range(-int(radius), int(radius) + 1):
        hit = gap[max(0, -dy):h - max(0, dy)] <= math.sqrt(radius * radius - dy * dy)
        out[max(0, dy):h - max(0, -dy)] |= hit
    return out


# ------------------------------------------------------------------ PNG

def write_png(path, image):
    """PNG à palette de 256 couleurs RGBA (k-moyennes en prémultiplié), zlib maximal."""
    h, w = image.shape[:2]
    px = np.rint(image * 255).astype(np.uint8)
    px[px[..., 3] == 0] = 0
    colors, index, count = np.unique(px.reshape(-1, 4), axis=0, return_inverse=True, return_counts=True)
    index = index.ravel()
    if len(colors) > 256:
        pts = colors.astype(np.float32)
        pts[:, :3] *= pts[:, 3:] / 255
        weight = np.sqrt(count)
        # Amorçage par les aplats, puis par les couleurs les plus éloignées.
        chosen = list(np.argsort(-count)[:24])
        gap = np.min(((pts[:, None] - pts[chosen][None]) ** 2).sum(2), axis=1)
        while len(chosen) < 256:
            best = int(np.argmax(gap * weight))
            chosen.append(best)
            gap = np.minimum(gap, ((pts - pts[best]) ** 2).sum(1))
        centers = pts[chosen].copy()
        for _ in range(6):
            nearest = np.argmin(((pts[:, None] - centers[None]) ** 2).sum(2), axis=1)
            for k in range(24, 256):   # les aplats restent exacts
                member = nearest == k
                if member.any():
                    centers[k] = np.average(pts[member], axis=0, weights=count[member])
        nearest = np.argmin(((pts[:, None] - centers[None]) ** 2).sum(2), axis=1)
        a = np.maximum(centers[:, 3:], 1e-6)
        centers[:, :3] = np.where(centers[:, 3:] > 0, centers[:, :3] * 255 / a, 0)
        colors, index = np.clip(np.rint(centers), 0, 255).astype(np.uint8), nearest[index]
    # Les entrées translucides d'abord : tRNS plus court.
    order = np.argsort(colors[:, 3], kind='stable')
    rank = np.empty(len(order), int)
    rank[order] = np.arange(len(order))
    colors, index = colors[order], rank[index].astype(np.uint8).reshape(h, w)
    raw = b''.join(b'\0' + row.tobytes() for row in index)

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))

    best = None
    for strategy in (0, 1, 2, 3):
        packer = zlib.compressobj(9, zlib.DEFLATED, 15, 9, strategy)
        data = packer.compress(raw) + packer.flush()
        best = data if best is None or len(data) < len(best) else best
    translucent = colors[colors[:, 3] < 255][:, 3]
    with open(path, 'wb') as fh:
        fh.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 3, 0, 0, 0))
                 + chunk(b'PLTE', colors[:, :3].tobytes()) + chunk(b'tRNS', translucent.tobytes())
                 + chunk(b'IDAT', best) + chunk(b'IEND', b''))


# ------------------------------------------------------------------ Bateau

def rect(x0, y0, x1, y1, lean=0.0):
    return poly([(x0, y0), (x1, y0), (x1 + lean, y1), (x0 + lean, y1)])


def draw_boat(s):
    c = THEME['PROPS']['boat']
    red = tones(c['shade'], c['base'], c['light'], hatch=7)
    ivory = tones(c['bandShade'], c['band'], mix(c['band'], '#fff8e6', 0.8))
    wood = tones(mix(c['deck'], c['ink'], 0.4), c['deck'])
    blue = tones(mix(c['keel'], c['ink'], 0.5), c['keel'], mix(c['keel'], c['roof'], 0.8))
    roof = tones(c['keel'], c['roof'])
    brass = tones(mix(c['brass'], c['ink'], 0.4), c['brass'])
    rope = tones(mix(c['rope'], c['deck'], 0.6), c['rope'])
    rubber = tones(c['ink'], mix(c['ink'], c['roof'], 0.45), c['roof'])

    # Haubans, derrière tout.
    s.rope([(12, 86), (58, 62), (103, 47)])
    s.rope([(12, 86), (-40, 52), (-95, 24)])

    # Pavois du bord opposé.
    s.part(curve([(-96, 10, 1), (-95, 28, 1), (-55, 21), (-10, 19), (38, 25), (78, 37), (104, 51, 1), (100, 20, 1)]), wood, 0.15)
    # Mât, mât de charge, fanion.
    s.part(ribbon([(9, 8), (10, 50), (13, 93)], [6.5, 5.5, 4]), wood, 0.9)
    s.part(ribbon([(12, 33), (34, 46), (60, 63)], [5, 4.4, 3.4]), wood, 0.9)
    s.rope([(60, 62), (59, 44), (57, 36)])
    s.rope([(60, 63), (36, 74), (13, 84)])
    s.part(curve([(11, 92, 1), (0, 95), (-12, 90), (-28, 93, 1), (-19, 86, 1), (-29, 80, 1), (-13, 78), (-1, 82), (11, 79, 1)]),
           tones(mix(c['flag'], c['deck'], 0.6), c['flag']), 0.5, bump=lambda x, y: 1.6 * np.sin(x / 3.6))
    s.part(ellipse(13, 95, 3, 3), brass, 1)

    # Casier de pêche à l'arrière.
    s.part(curve([(-93, 12, 1), (-94, 31), (-87, 41), (-74, 41), (-68, 32), (-68, 10, 1)]), rope, 0.35)
    for x0, x1 in ((-90, -79), (-83, -72), (-76, -69)):
        s.stroke([(x0, 20), (x1, 39)], 1.75, taper=(0, 0))
    for x0, x1 in ((-72, -83), (-79, -90), (-86, -93)):
        s.stroke([(x0, 20), (x1, 38)], 1.75, taper=(0, 0))

    # Cabine : façade qui penche vers l'avant.
    s.part(ribbon([(-52, 60), (-53, 76)], [8, 7], step=0.5), blue, 0.8)
    s.part(ribbon([(-58, 76), (-48, 77.5)], 5), blue, 0.9)
    s.part(curve([(-63, 5, 1), (-61, 59, 1), (-4, 62, 1), (-12, 5, 1)]), ivory, 0.6, cap=2.2, zones=[
        (rect(-80, 0, 10, 24), tones(mix(c['cabinShade'], c['deck'], 0.35), c['cabinShade'], c['cabin']), False)])
    for outline in ([(-28, 37, 1), (-26.5, 53, 1), (-10.5, 54, 1), (-13.5, 37, 1)], [(-52, 37, 1), (-51, 52, 1), (-35, 53, 1), (-35.5, 37, 1)]):
        x = outline[0][0]
        s.part(curve(outline), tones(mix(c['glass'], c['roof'], 0.55), c['glass'], '#f7fdf6'), 0.05, line=2.2, zones=[
            (poly([(x + 3, 34), (x + 8, 34), (x + 15, 58), (x + 10, 58)]), flat('#f7fdf6'), False)])
    s.part(curve([(-71, 57), (-69, 64), (-38, 69), (-2, 67.5), (5, 63), (2, 58), (-30, 60)]), roof, 0.8, line=2.2)
    # Bouée de sauvetage.
    s.part(ellipse(-20.5, 25, 9, 9), tones(c['shade'], c['base'], c['light']), 0.6, zones=[
        (poly([(-23.5, 40), (-17.5, 40), (-17.5, 8), (-23.5, 8)]), ivory, False),
        (poly([(-34, 28), (-8, 28), (-8, 22), (-34, 22)]), ivory, False)])
    s.part(ellipse(-20.5, 25, 3.8), flat(c['cabinShade']), 0)

    # Treuil et bouées de casier sur le pont avant.
    s.part(rect(32, 14, 47, 33, 1), blue, 0.4)
    s.part(ellipse(39.5, 34, 8, 7), rope, 0.9)
    for x in (35.5, 39.5, 43.5):
        s.stroke([(x - 0.6, 39.4), (x + 0.6, 34), (x - 0.4, 28.6)], 1.75, taper=(0.2, 0.2))
    s.part(ribbon([(46, 35), (52, 42)], 2.6), brass, 0.6)
    s.part(ellipse(74, 40, 6.5, 6), tones(mix(c['flag'], c['deck'], 0.6), c['flag']), 1)
    s.part(ellipse(64, 34.5, 6, 6), tones(c['shade'], c['light']), 1)

    # Coque.
    hull = curve([(-100, 21, 1), (-60, 13.5), (-15, 11), (35, 17), (75, 29), (107, 46, 1), (104, 29), (97, 9), (86, -10),
                  (70, -26), (48, -33), (-20, -35), (-76, -34, 1), (-87, -20), (-96, 0)])
    s.part(hull, red, 0.75, tilt=(0, 0.1), zones=[
        (curve([(-130, -1.5, 1), (-40, -3), (40, -2), (130, 4, 1), (130, -60, 1), (-130, -60, 1)]), ivory, False),
        (curve([(-130, -6, 1), (-40, -7.5), (40, -6.5), (130, -1, 1), (130, -60, 1), (-130, -60, 1)]), blue, True)])
    s.stroke([(-90, 6), (-50, 1.5), (-34, 1)], 1.75)
    s.stroke([(2, 1.5), (18, 3), (28, 4)], 1.75)
    s.stroke([(54, 11), (74, 17), (92, 26)], 1.75)
    s.stroke([(62, 4), (76, 8), (88, 14)], 1.75)
    s.stroke([(-74, -20), (-30, -22), (10, -21)], 1.75)
    s.stroke([(30, -20), (52, -17), (66, -11)], 1.75)
    # Liston, plus épais à l'étrave.
    s.part(ribbon([(-101, 20), (-60, 12), (-15, 9.5), (35, 15.5), (75, 27), (107, 45)], [8, 7, 7, 7, 7.5, 9]), ivory, 0.7, line=2.4)
    # Écubier et rouille.
    s.part(ellipse(88, 21, 4, 3.4, 20), brass, 0.8)
    s.decal(ellipse(88, 21, 1.8, 1.5), s.ink)
    # Échelle de plongée en laiton : c'est par là qu'on remonte.
    for x in (-44, -31.5):
        s.part(ribbon([(x, 16), (x, -27)], 3, step=0.5), brass, 0.5)
    for y in (3, -7.5, -18):
        s.part(ribbon([(-43, y), (-32.5, y)], 3, step=0.5), brass, 0.5)
    # Pneu en défense.
    s.stroke([(9, 15), (10, 6)], 2.4, taper=(0, 0))
    s.part(ellipse(10, -2, 10.5, 10.5, wobble=0.012), rubber, 0.8, line=2.2)
    s.part(ellipse(10.2, -2.3, 4.4), flat(mix(c['roof'], c['bandShade'], 0.25)), 0)


# ------------------------------------------------------------------ Palourde

CUSPS = [(-20.5, 20), (-7.5, 18.5), (7, 18.5), (20, 20)]
LOBES = [(27.5, 15), (13.5, 12), (-0.5, 11), (-14, 12), (-27, 15)]


def ribs(ux, uy, corners, height):
    """Cannelures en éventail depuis le crochet (ux, uy), une par lobe."""
    angles = sorted(math.atan2(x - ux, abs(y - uy)) for x, y in corners)

    def bump(x, y):
        k = np.interp(np.arctan2(x - ux, np.maximum(np.abs(y - uy), 0.5)), angles, range(len(angles)))
        far = np.clip(np.hypot(x - ux, y - uy) / 24, 0, 1)
        return height * far * np.abs(np.sin(math.pi * k)) ** 0.7
    return bump


def algae(s, c, x=-25, y=5.6):
    green = tones(mix(c['algae'], c['ink'], 0.4), c['algae'])
    s.part(ribbon([(x + 3, y - 3), (x - 2, y + 7), (x - 1, y + 15), (x - 6, y + 21)], [5, 5.5, 4.5, 2]), green, 0.7)
    s.part(ribbon([(x + 6, y - 4), (x + 1, y + 4), (x + 4, y + 11)], [4.5, 5, 2]), green, 0.7)
    s.part(ribbon([(x + 1, y - 3), (x - 5, y + 2), (x - 7, y + 9)], [4.5, 4.5, 2]), green, 0.7)


def draw_clam(s, state):
    c = THEME['PROPS']['clam']
    shell = tones(c['shade'], c['base'], c['light'], wobble=0.14)
    lip = tones(mix(c['lip'], c['base'], 0.4), c['lip'], bias=0.5, t2=1.25)
    low_shell = tones(c['shade'], c['base'], c['light'], bias=0.3, wobble=0.14)
    flesh = tones(c['fleshShade'], c['flesh'])
    lift = {'closed': 0, 'half': 8, 'open': 0}[state]

    if state == 'open':
        # Valve du fond, vue par l'intérieur.
        def fan(k, dip, cy=10):
            pts = [(-24 * k, cy - 2, 1)]
            for i in range(5):
                a0, a = math.radians(166 - 30.4 * i), math.radians(166 - 30.4 * (i + 0.5))
                r0 = 1 - (dip if i else 0.02)
                pts.append((33.5 * k * r0 * math.cos(a0), cy + 49 * k * r0 * math.sin(a0), 1 if i else 0))
                pts.append((35 * k * math.cos(a), cy + 51.5 * k * math.sin(a)))
            pts += [(33 * k * math.cos(math.radians(14)), cy + 49 * k * math.sin(math.radians(14))), (24 * k, cy - 2, 1)]
            return curve(pts)
        s.part(fan(1, 0.09), shell, 0.35)
        s.part(fan(0.88, 0.09), lip, 0.12)
        s.part(fan(0.74, 0.09), flesh, -0.4, zones=[
            (ellipse(0, 14, 17, 15), flat(c['fleshShade']), False)])
        for a, r0, r1 in ((42, 21, 30), (67, 22, 34), (90, 21, 32), (113, 23, 34), (138, 20, 29)):
            d = (math.cos(math.radians(a)) * 0.68, math.sin(math.radians(a)))
            s.stroke([(d[0] * r0, 10 + d[1] * r0), (d[0] * r1, 10 + d[1] * r1)], 1.75, c['fleshShade'])
    else:
        # Fond sombre de la fente.
        s.part(curve([(-26, 6, 1), (-28, 15), (-26, 22 + lift, 1), (0, 26 + lift), (27, 22 + lift, 1), (28.5, 15), (26, 6, 1)]), flat(c['ink']), 0)

    if state != 'closed':
        # Chair : bourrelet et coussin central.
        top = 23 if state == 'open' else 22
        s.part(curve([(-25, 8, 1), (-27, top - 4), (-20, top - 1), (-12, top - 3), (0, top - 4 if state == 'open' else top), (12, top - 3),
                      (20, top), (27, top - 3), (25, 8, 1)]), flesh, 0.7)
    if state == 'open':
        s.part(curve([(-16, 11), (-13, 19.5), (-4, 22), (5, 22), (13.5, 19.5), (16, 11), (0, 6)]),
               tones(c['fleshShade'], mix(c['flesh'], c['lip'], 0.45), c['lip']), 0.6)
        s.stroke([(-8, 18.8), (0, 16.4), (8, 18.8)], 1.75, c['fleshShade'], (0.3, 0.3))

    # Valve du bas : bord en vagues.
    drop = -2.3 if state == 'closed' else (-3.4 if state == 'half' else -1)
    wave = [(-31.5, 20 + drop, 1)]
    for lobe, cusp in zip(LOBES[::-1], CUSPS + [None]):
        wave.append((lobe[0], lobe[1] + drop))
        if cusp:
            wave.append((cusp[0], cusp[1] + drop, 1))
    wave.append((32.5, 20.5 + drop, 1))
    low = wave + [(30.5, 9.5), (23, 2.4), (9, 0), (-11, 0), (-23.5, 2.2), (-30.5, 9)]
    corners = [(-33, 14)] + CUSPS + [(33, 14)]
    s.part(curve(low), low_shell, 0.55, bump=ribs(0, -16, corners, 3), zones=[
        (np.vstack([curve(wave, False), curve(wave, False)[::-1] - [0, 3.2]]), lip, False)])
    for (x, y), k in zip(CUSPS, (0.62, 0.55, 0.6, 0.5)):
        s.stroke([(x, y + drop - 1.5), (x * 0.9, (y + drop) * (1 - k))], 1.9, taper=(0, 0.8))

    if state != 'open':
        # Valve du dessus : dôme cannelé.
        up = lift
        squash = 0.93 if state == 'half' else 1
        top = [(-32.5, 20), (-33.6, 27), (-29, 36), (-19.5, 42.4), (-7, 45.8), (4, 46), (17, 43.4), (27, 37), (33.4, 28.5), (33, 20)]
        pts = [(x, 20 + (y - 20) * squash + up, 1 if i in (0, 9) else 0) for i, (x, y) in enumerate(top)]
        rim = []
        for lobe, cusp in zip(LOBES, CUSPS[::-1] + [None]):
            rim.append((lobe[0], lobe[1] + up))
            if cusp:
                rim.append((cusp[0], cusp[1] + up, 1))
        edge = curve([(33, 20 + up, 1)] + rim + [(-32.5, 20 + up, 1)], False)
        s.part(curve(pts + rim), shell, 0.7, bump=ribs(-1, 52 + up, [(-36, 20 + up)] + [(x, y + up) for x, y in CUSPS] + [(36, 20 + up)], 4.2),
               zones=[(np.vstack([edge, edge[::-1] + [0, 3.8]]), lip, False)])
        for (x, y), k in zip(CUSPS, (0.72, 0.6, 0.66, 0.78)):
            tip = (-1 + (x + 1) * (1 - k) * 1.1, y + (47 * squash - y) * k + up)
            mid = ((x + tip[0]) / 2 + x * 0.17, (y + up + tip[1]) / 2 + 1.5)
            s.stroke([(x, y + up + 1), mid, tip], 2.2, taper=(0, 0.8))
        # Stries de croissance.
        s.stroke([(9.6, 27 + up), (14, 27.4 + up), (17, 29.4 + up)], 1.75, c['shade'], (0.4, 0.4))
        s.stroke([(-16, 29.4 + up), (-12.6, 28 + up), (-9, 27.4 + up)], 1.75, c['shade'], (0.4, 0.4))
        s.stroke([(3, 26 + up), (0, 25.4 + up), (-3.4, 26 + up)], 1.75, c['shade'], (0.4, 0.4))
        s.stroke([(28.4, 25 + up), (26, 28 + up)], 1.75, c['shade'], (0.4, 0.4))
    algae(s, c)


# ------------------------------------------------------------------ Coffre

def draw_chest(s, is_open):
    c = THEME['PROPS']['chest']
    wood = tones(c['shade'], c['base'], c['light'], hatch=7, t2=0.78)
    metal = tones(c['metalShade'], c['metal'], c['metalLight'])
    gold = tones(c['goldenShade'], c['gold'], c['goldLight'])

    def nail(x, y, r=1.7):
        s.decal(ellipse(x, y, r), s.ink)
        s.decal(ellipse(x - 0.35, y + 0.45, r * 0.55), c['metalLight'])

    if is_open:
        # Couvercle rabattu vers l'arrière, vu par l'intérieur.
        s.part(curve([(-30, 24, 1), (-33, 44), (-31, 58), (-20, 65), (2, 67), (22, 64.5), (32, 57), (34, 43), (30, 24, 1)]), wood, 0.6, cap=4)
        s.part(curve([(-26, 24, 1), (-28, 44), (-25.5, 54.5), (-16, 59.5), (2, 61), (18, 59), (26.5, 54), (28.5, 43), (26, 24, 1)]),
               tones(mix(c['inside'], c['ink'], 0.6), c['inside'], c['shade'], t2=0.86), -0.35)
        for x in (-12.5, 14):
            s.stroke([(x, 34), (x * 1.04, 46), (x * 0.98, 56)], 1.75, c['shade'], (0.3, 0.3))
        for x in (-18, 18.5):
            s.part(curve([(x - 3.6, 55, 1), (x - 3.8, 65.5, 1), (x + 3.8, 65.8, 1), (x + 3.6, 55, 1)]), metal, 0.5, cap=1.5)
        # Butin en dôme.
        s.part(curve([(-27, 22, 1), (-26, 33), (-17, 40), (-4, 45), (8, 44), (19, 38), (26, 32), (27, 22, 1)]), gold, 0.55,
               bump=lambda x, y: 0.9 * np.sin(x * 0.9) * np.cos(y * 0.9))
        for pts in ([(-22, 33), (-19, 35.5), (-15, 34.5)], [(0, 33.5), (3, 35.5), (6.5, 34)], [(18, 32), (20.5, 33.5), (23, 31.5)]):
            s.stroke(pts, 1.75, c['goldenShade'], (0.3, 0.3))
        relic = THEME['LOOT']['relic']
        s.part(ellipse(12.5, 40.5, 6.8, 5.8, -14), tones(relic['shade'], relic['base'], relic['light']), 1)
        s.decal(ellipse(10.2, 42.8, 2, 1.2, 25), relic['light'])
        for x, y, rx, ry, a in ((-13, 39, 7, 6.2, 14), (0.5, 38.5, 7, 6.6, -6), (-20, 31.5, 5.8, 5.2, 20)):
            s.part(ellipse(x, y, rx, ry, a), gold, 0.5, cap=1.6)
            s.stroke(ellipse(x, y, rx * 0.55, ry * 0.55, a)[:16], 1.75, c['goldenShade'], (0.3, 0.3))
            s.decal(ellipse(x - rx * 0.36, y + ry * 0.42, 1.9, 1.2, 35), c['goldLight'])

    # Caisse : trois planches, un peu plus étroite en bas.
    body = curve([(-31, 27.5, 1), (-30, 14), (-28.5, 1.5, 1), (-26.5, 0, 1), (27, 0, 1), (29, 2, 1), (30.5, 15), (31.5, 27.5, 1)])
    planks = lambda x, y: 1.5 * np.abs(np.sin(math.pi * (y + 0.1) / 9.4)) ** 0.5
    s.part(body, wood, 0.55, cap=3.5, bump=planks)
    s.stroke([(-30, 18.6), (-8, 18.3), (12, 18.9), (30.5, 18.7)], 2, taper=(0, 0))
    s.stroke([(-29, 9.3), (-10, 9.7), (9, 9.1), (30, 9.4)], 2, taper=(0, 0))
    for pts in ([(-10, 14.5), (-3, 13.6), (3, 14.3)], [(-7, 5), (0, 4.6), (9, 5.2)], [(5, 22), (9, 22.6), (12.5, 22)]):
        s.stroke(pts, 1.75, c['shade'], (0.3, 0.5))
    if not is_open:
        # Couvercle bombé.
        lid = curve([(-33, 26, 1), (-33.5, 35), (-29, 44), (-18, 49), (2, 50.5), (19, 49), (29.5, 44), (34, 35), (33.5, 26, 1)])
        s.part(lid, wood, 0.75, cap=7, line=2.4, bump=lambda x, y: 1.2 * np.abs(np.sin(math.pi * (y - 26) / 8.6)) ** 0.5)
        s.stroke([(-33, 34.6), (-12, 35.6), (10, 35.8), (33, 34.8)], 2, taper=(0, 0))
        s.stroke([(-27, 43.6), (-8, 44.7), (9, 44.8), (28, 43.4)], 2, taper=(0.1, 0.1))
        s.stroke([(-8, 39.5), (0, 40.6), (9, 40)], 1.75, c['shade'], (0.3, 0.5))
        s.stroke([(-11, 30), (-5, 31), (-1, 30.4)], 1.75, c['shade'], (0.3, 0.5))

    # Ferrures.
    for x, k in ((-18.5, 1), (19, -1)):
        s.part(curve([(x - 3.9, 27, 1), (x - 3.6 + k * 0.5, -0.2, 1), (x + 3.6 + k * 0.5, -0.2, 1), (x + 3.9, 27, 1)]), metal, 0.5, cap=1.5)
        nail(x + k * 0.2, 5)
        nail(x, 14)
        if not is_open:
            s.part(curve([(x - 4.2, 26, 1), (x - 4 - k * 0.2, 38), (x - 3.4 + k * 1.2, 49.4, 1), (x + 3.8 + k * 1.2, 49.6, 1), (x + 4, 38), (x + 4.2, 26, 1)]),
                   metal, 0.5, cap=1.5, line=2)
            nail(x + 0.2, 31.5)
            nail(x + k * 0.6, 43)
    # Coins usés.
    s.part(curve([(-29.6, 8, 1), (-28.6, 0, 1), (-21, 0, 1), (-24, 3.4)]), metal, 0.6, cap=1.5)
    s.part(curve([(21.5, 0, 1), (29, 0, 1), (30.4, 9, 1), (25.5, 4)]), metal, 0.6, cap=1.5)
    # Liseré du bord et serrure.
    if is_open:
        s.part(curve([(-32.5, 24.5, 1), (-33, 29.5, 1), (33.5, 29.5, 1), (33, 24.5, 1)]), tones(c['shade'], c['light'], mix(c['light'], c['metalLight'], 0.5)), 0.5, cap=2)
    y = 25.5 if not is_open else 22
    s.part(ellipse(0.4, y, 7.4, 7.6), metal, 0.6, cap=3, line=2.4)
    s.decal(ellipse(0.4, y + 1.3, 2.1, 2.1), s.ink)
    s.decal(poly([(-0.5, y + 1), (1.3, y + 1), (2.2, y - 4.2), (-1.4, y - 4.2)]), s.ink)


# ------------------------------------------------------------------ Mine

def draw_mine(s):
    c = THEME['PROPS']['mine']
    steel = tones(c['shade'], c['base'], c['light'])
    horn = tones(c['hornShade'], c['horn'], c['band'], bias=0.16)
    chain = tones(c['shade'], c['chain'], c['light'], bias=0.15)

    # Anneau de mouillage : la chaîne, dessinée par le jeu, part de (0, -27).
    s.part(ribbon([(0, -20.8), (6, -26), (0, -31.4), (-6, -26)], 3.8, closed=True, step=0.4), chain, 0.6)

    # Huit cornes coniques, jamais tout à fait régulières.
    for a, length, base, bend in ((21, 29.4, 6.8, 2), (66, 28.6, 7, -3), (110, 29.4, 6.6, 3), (156, 28.6, 7, -2),
                                  (201, 29.2, 6.8, 3), (242, 28.8, 6.8, -3), (298, 29, 7, 2), (338, 28.6, 6.6, -2)):
        cone = curve([(15, -base * 1.1, 1), (20, -base * 0.84), (length, bend * 0.18, 1), (20, base * 0.84), (15, base * 1.1, 1)], step=0.4)
        s.part(move(cone, angle=a), horn, 0.8)
        t = math.radians(a)
        s.tip(length * math.cos(t) - bend * 0.18 * math.sin(t), length * math.sin(t) + bend * 0.18 * math.cos(t), a, 3.6)
    s.part(ellipse(0, 0, 22, 22, wobble=0.006), steel, 0.92, line=THIN, zones=[
        # Bande équatoriale, courbée par une légère plongée.
        (np.vstack([curve([(-25, 5.5), (-12, 1), (0, -0.2), (12, 1), (25, 5.5)], False),
                    curve([(-25, -2), (-12, -6.6), (0, -7.8), (12, -6.6), (25, -2)], False)[::-1]]),
         tones(c['hornShade'], c['band'], mix(c['band'], '#fff8e6', 0.8), bias=0.12), True),
    ])
    # Coulures de rouille, sous la bande.
    s.decal(curve([(-14.5, -8, 1), (-14, -11), (-12.6, -15.5), (-11.4, -11), (-9.6, -10), (-8.6, -13), (-7.6, -10.4), (-7.2, -9.4, 1)]), c['rust'])
    s.decal(curve([(9.4, -9, 1), (9.8, -12), (11, -14.4), (12, -11), (12.6, -8.4, 1)]), c['rust'])
    # Embases de cornes et rivets vus de face.
    for x, y in ((-16.5, 1), (16.5, 1), (-9, -3.6), (9, -3.6)):
        s.decal(ellipse(x, y - 0.8, 1.2), s.ink)
    s.stroke([(-16.5, 10), (-13.5, 7.4), (-10.6, 6)], 1.75, taper=(0.4, 0.4))
    s.stroke([(13.6, 11.6), (15, 9), (15.2, 6.4)], 1.75, taper=(0.4, 0.4))
    # Voyant éteint, serti.
    s.part(ellipse(0, 9.2, 7.2, 6.6), chain, 0.6, cap=1.6)
    s.part(ellipse(0, 9.4, 5, 4.6), tones(mix(c['lampOff'], c['ink'], 0.4), c['lampOff'], mix(c['lampOff'], c['band'], 0.45), t2=0.88), 0.9)


# ------------------------------------------------------------------ Perles

def draw_pearl(s, kind):
    c = THEME['LOOT'][kind]
    s.outline = THIN
    s.detail = 0.35
    pal = tones(c['shade'], c['base'], c['light'], wobble=0.1, t2=2 if kind != 'white' else 0.93)
    r = 13 if kind == 'mythic' else 10
    if kind == 'mythic':
        # Flamme en S des perles de conque.
        flame = curve([(3.5, 12.6, 1), (-3.6, 8), (-4.6, 3), (0.6, -1), (3, -4.4), (-0.6, -8.6), (-6.4, -11, 1), (2, -10.8), (8, -6), (7, -0.4), (1.6, 3.6), (1, 7)], step=0.3)
        s.part(ellipse(0, 0, r, r, step=0.4), pal, 1, zones=[(flame, tones(mix(c['base'], c['light'], 0.55), c['light']), False)])
        s.decal(ellipse(-6.6, 6.2, 2.5, 1.7, 45, 0.3), c['light'])
        s.decal(ellipse(7.8, 6.2, 1, 1.7, 40, 0.3), c['light'])
        return None

    def arc(radius, a0, a1, width):
        t = np.radians(np.linspace(a0, a1, 9))
        s.decal(ribbon(np.stack([radius * np.cos(t), radius * np.sin(t)], 1), width, (0.35, 0.35), 0.3), c['light'])

    if kind == 'black':
        # Croissant clair épais, et liseré clair autour de l'encre.
        s.part(ellipse(0, 0, r, r, step=0.4), pal, 1)
        moon = curve([(-2.5, 8.3, 1), (-7.6, 4.4), (-8.4, -2.4), (-4.2, -7.4, 1), (-5.2, -1.4), (-4.2, 3.4)], step=0.3)
        s.decal(moon, c['light'])
        s.decal(ellipse(3.6, 5.4, 1.5, 1.1, -35, 0.3), c['light'])
        return {'rim': (c['light'], 1.2)}
    s.part(ellipse(0, 0, r, r, step=0.4), pal, 1)
    if kind == 'blue':
        arc(6.6, 205, 320, 2.2)
    if kind == 'gold':
        arc(7.1, 200, 325, 1.9)
        arc(3.6, 205, 320, 1.9)
    s.decal(ellipse(-3.8, 4.4, 2.7, 2, 42, 0.3), mix(c['light'], '#fff8e6', 0.6) if kind != 'white' else c['light'])
    return None


# ------------------------------------------------------------------ Requin

def tooth(x, y, length, width, lean=0.0, down=True):
    k = -1 if down else 1
    return curve([(x - width / 2, y, 1), (x + lean * 0.35 - width * 0.22, y + k * length * 0.55), (x + lean, y + k * length, 1),
                  (x + lean * 0.35 + width * 0.32, y + k * length * 0.5), (x + width / 2, y, 1)], step=0.4)


def draw_shark(s):
    c = THEME['CREATURES']['shark']
    skin = tones(c['shade'], c['body'], mix(c['body'], c['light'], 0.38), t1=0.24)
    pale = tones(mix(c['light'], c['body'], 0.38), c['light'], t1=0.14, bias=0.24)
    # Nageoires du bord opposé.
    s.part(curve([(20, -14, 1), (14, -24), (4, -31, 1), (5, -22), (4, -13, 1)]), flat(c['shade']), 0.3)
    # Caudale : grand lobe haut, encoche, lobe bas court.
    tail = s.part(curve([(-50, 5, 1), (-62, 11), (-73, 25), (-83, 36, 1), (-82, 25), (-79, 17, 1), (-76.5, 14.5, 1), (-73, 5), (-76, -6), (-82, -16.5, 1),
                         (-70, -12), (-60, -6), (-50, -4, 1)]), skin, 0.45, line=2.4)
    s.tip(-83, 36, 135, 3)
    s.tip(-82, -16.5, 222, 3.4)
    # Seconde dorsale, anale.
    s.part(curve([(-33, 10, 1), (-39, 16), (-47, 18.5, 1), (-45, 12), (-46, 7, 1)]), skin, 0.5)
    s.part(curve([(-30, -7, 1), (-38, -13), (-45, -16, 1), (-43, -9), (-44, -4, 1)]), skin, 0.5)
    # Dorsale haute, bord de fuite entaillé.
    s.part(curve([(25, 16, 1), (17, 27), (7, 37), (-5, 42, 1), (-4, 35), (-7.5, 32, 1), (-3.5, 30, 1), (-5, 23), (-12, 15, 1)]), skin, 0.5)

    s.tip(-5, 42, 130, 3)
    # Corps, mâchoire basse décrochée.
    body = curve([(84.6, 5), (76, 11.5), (60, 17.5), (40, 21), (18, 21), (-6, 18), (-30, 11.5), (-50, 5.4), (-63, 3.6, 1), (-63, -2.4, 1), (-48, -4.6),
                  (-26, -11), (0, -18), (24, -21.5), (42, -22.5), (56, -21.5), (66, -17.5, 1), (65.5, -10, 1), (68, -3, 1), (79, -1.5), (84.6, 1.2)])
    belly = curve([(96, 3.5, 1), (80, 3), (64, 0), (50, 3), (38, -1.5), (20, 0.5), (0, -4), (-20, -3.4), (-40, -3.6), (-60, -3.6, 1), (-70, -50, 1), (96, -50, 1)])
    mouth = curve([(74, -2.6, 1), (60, -3), (48, -5.5), (41, -9.4, 1), (48, -14), (56, -16.6), (66, -17, 1), (74, -12, 1)])
    s.part(body, skin, 0.62, line=2.4, gid=tail, zones=[(belly, pale, False), (mouth, flat(c['accent']), True)])
    ivory = tones(mix(c['eye'], c['body'], 0.3), c['eye'])
    for x, y, l, w, lean in ((66, -3, 7.4, 6, 0.4), (60, -3, 6.6, 5.8, -0.4), (54.2, -4, 5.8, 5.4, -0.8), (48.8, -5.4, 4.6, 5, -1)):
        s.part(tooth(x, y + 0.6, l, w, lean), ivory, 0.1, line=1.4)
    for x, y, l, w, lean in ((63, -17.2, 6.2, 5.4, 0.8), (56.6, -16.8, 5.2, 5.4, 0.4), (50.6, -15.2, 4, 5, 0.6)):
        s.part(tooth(x, y - 0.4, l, w, lean, False), ivory, 0.1, line=1.4)
    # Ouïes, œil à paupière plate, cicatrice, narine.
    for x, h in ((33, 13), (27, 12.4), (21.4, 11)):
        s.stroke([(x + 1.6, h * 0.62), (x - 1.4, 0.5), (x + 0.6, -h * 0.55)], 2.2, taper=(0.35, 0.45))
    s.part(ellipse(57, 7.4, 5, 4.7), flat(c['eye']), 0)
    s.decal(ellipse(58.6, 6.8, 2.1, 2.4), s.ink)
    s.decal(curve([(49.4, 14.4, 1), (50, 10.8), (56, 10), (64.6, 7.4, 1), (62.4, 12.4), (56, 15)]), c['body'])
    s.stroke([(49.4, 11.2), (56, 10.4), (65, 7.2)], 2.8, taper=(0.3, 0.2))
    s.stroke([(77, 6.8), (75, 6)], 1.9, taper=(0, 0.6))
    s.stroke([(2, 14.6), (-2.5, 11), (-5, 6.4)], 1.75, mix(c['body'], c['light'], 0.55), (0.4, 0.4))
    s.stroke([(-5, 12.6), (0, 9)], 1.75, mix(c['body'], c['light'], 0.55), (0.3, 0.3))
    s.stroke([(-52, 1.5), (-40, 2.6), (-28, 4.4)], 1.75, taper=(0.3, 0.6))
    # Pectorale, devant.
    s.part(curve([(27, -8, 1), (21, -17), (11, -27), (-3, -33, 1), (0, -24), (3, -16), (6, -9.5), (16, -6.5)]), skin, 0.6)
    s.tip(-3, -33, 233)
    s.stroke([(8, -21), (12, -15), (15, -11)], 1.75, taper=(0.4, 0.5))


# ------------------------------------------------------------------ Poisson-lanterne

def draw_anglerfish(s):
    c = THEME['CREATURES']['anglerfish']
    skin = tones(c['shade'], c['body'], c['light'], t1=0.26, t2=0.86)
    dark = mix(c['shade'], c['ink'], 0.6)
    ivory = tones(mix(c['eye'], c['shade'], 0.35), c['eye'])
    # Queue en lambeaux, minuscule dorsale.
    s.part(curve([(-36, 6, 1), (-45, 12), (-56, 16.5, 1), (-51, 8), (-57, 2, 1), (-51, -2), (-55, -12, 1), (-45, -9), (-36, -7, 1)]), skin, 0.4)
    for y0, y1 in ((4, 9), (0, 1), (-4.5, -6.5)):
        s.stroke([(-41, y0), (-50, y1)], 1.75, taper=(0.4, 0.4))
    s.part(curve([(-12, 28, 1), (-18, 37), (-25, 41, 1), (-25, 35, 1), (-33, 35, 1), (-31, 27), (-33, 18, 1)]), skin, 0.4)
    # Tige : le jeu accroche le leurre à son bout, en (46, 42).
    s.part(ribbon([(9, 28), (13, 38), (24, 43.6), (36, 43.4), (46, 40.6)], [5.5, 3.8, 3.2, 3, 2.8]), skin, 0.8)

    body = curve([(-43, 2), (-38, 18), (-24, 30), (-4, 35.5), (15, 34.5), (33, 27), (47, 18), (53.5, 12, 1), (52, -4), (57.5, -19, 1), (54, -29), (42, -37),
                  (20, -40.5), (-4, -39), (-25, -32), (-39, -17)])
    mouth = curve([(58, 11, 1), (42, 10), (28, 7.5), (14, 3.5), (0, -1.6), (-13, -7, 1), (0, -11), (11, -14.5), (24, -20), (40, -24), (60, -21, 1), (58, -5, 1)])
    s.part(body, skin, 0.6, zones=[(mouth, flat(dark), True)])
    # Dents : mêmes pointes que drawAnglerTeeth (rendu du jeu), qui les redessine dans l'obscurité.
    top = [((-7, -5), (-4.5, -9.5), (-1.5, -2.6)), ((1, -2), (4.5, -9), (8, 0)), ((8, 0), (12, -4), (15, 3)), ((15, 3), (21, -9), (25, 6)), ((25, 6), (30, -3), (33, 7.6)), ((33, 7.6), (39, -8), (43, 9)), ((43, 9), (48, -4), (50, 10))]
    low = [((3, -10), (6, -5.5), (10, -12)), ((11, -12), (16, -10), (19, -16)), ((19, -16), (25, -8), (29, -19)), ((29, -19), (34, -11), (38, -21)), ((38, -21), (43, -9), (47, -22)), ((47, -22), (53, -5), (54, -21))]
    for side, k in ((top, 1), (low, -1)):
        for a, b, d in side:
            s.part(curve([(a[0], a[1] + 4 * k, 1), (a[0] + 0.2, a[1], 1), (b[0], b[1], 1), (d[0] - 0.2, d[1], 1), (d[0], d[1] + 4 * k, 1)], step=0.4), ivory, 0.35, line=1.4)
    # Lèvres charnues qui cachent la racine des dents.
    s.part(ribbon([(-14, -5.5), (0, 0.8), (14, 6), (28, 10.4), (42, 13), (53, 13.2)], [4.5, 6, 6.5, 6.5, 6, 5]), skin, 0.8)
    s.part(ribbon([(-13, -7.5), (0, -13.4), (11, -17.4), (24, -22.8), (40, -26.4), (56, -23)], [4.5, 6, 6.5, 7, 7, 6]), skin, 0.8)
    # Œil mauvais, trop petit.
    s.part(ellipse(20, 21, 6.2, 6), flat(c['eye']), 0)
    s.decal(ellipse(22, 20.2, 2.3, 2.7), s.ink)
    s.decal(curve([(11, 29.5, 1), (11.4, 25), (20, 24), (28.6, 20, 1), (27, 26), (20, 29.6)]), c['body'])
    s.stroke([(11, 25.6), (20, 24.4), (29.4, 19.8)], 3, taper=(0.3, 0.2))
    # Verrues, ouïe, nageoire minuscule.
    for x, y, r in ((-13, 14, 2.6), (-22, 8, 1.9), (-5, 20, 1.8), (24, -33, 2.2), (13, -32, 1.7), (-29, 0, 1.7)):
        s.decal(ellipse(x, y, r, r * 0.9), c['light'])
    s.stroke([(-20, -3), (-23.5, -10), (-21, -18)], 2.2, taper=(0.4, 0.4))
    s.part(curve([(-15, -20, 1), (-24, -22), (-33, -29, 1), (-26, -30), (-25, -35, 1), (-18, -32), (-11, -26, 1)]), skin, 0.6)
    s.stroke([(-18, -24), (-25, -27)], 1.75, taper=(0.4, 0.4))


# ------------------------------------------------------------------ Méduse

def draw_jellyfish(s):
    c = THEME['CREATURES']['jellyfish']
    skin = tones(c['shade'], c['body'], c['light'], t1=0.2, t2=0.95, bias=0.06)
    pale = tones(mix(c['accent'], c['body'], 0.45), c['accent'])
    back = flat(mix(c['accent'], c['body'], 0.45))
    # Filaments : deux derrière, trois devant.
    s.part(ribbon([(-9, 6), (-13, -4), (-7, -13), (-12, -22), (-8, -29)], [5, 5, 4.4, 3.4, 1.6]), back, 0)
    s.part(ribbon([(10, 6), (8, -4), (13, -12), (8, -20), (12, -27)], [5, 5, 4.4, 3.4, 1.6]), back, 0)
    s.part(ribbon([(-17, 8), (-20, -2), (-15, -10), (-19, -18), (-17, -23)], [5, 5.4, 4.6, 3.4, 1.6]), pale, 0.7)
    s.part(ribbon([(1, 6), (-3, -6), (3, -15), (-2, -24), (2, -32)], [5.6, 6.2, 5.4, 4, 1.6]), pale, 0.7)
    s.part(ribbon([(17, 8), (20, -1), (15, -9), (20, -17), (18, -25)], [5, 5.4, 4.6, 3.4, 1.6]), pale, 0.7)
    # Dessous de cloche.
    s.part(curve([(-19, 9, 1), (0, 12), (20, 9, 1), (14, 3.6), (0, 2.2), (-13, 3.6)]), flat(c['shade']), 0)
    # Bonnet, penché, à six pointes.
    s.part(curve([(-23, 3, 1), (-22.4, 13), (-17, 25), (-6, 32.2), (5, 32.2), (16, 26.5), (22, 15), (23.6, 4, 1), (19.4, 8.4, 1), (14.4, 0.6, 1), (9.6, 7, 1),
                  (4.4, -0.8, 1), (0, 6.4, 1), (-5.2, -0.6, 1), (-9.8, 7, 1), (-14.6, 1, 1), (-19, 8.4, 1)]), skin, 0.8)
    s.decal(ellipse(-9, 24.6, 4.6, 2.9, 38), c['light'])
    s.decal(ellipse(8, 25.4, 2.6, 1.9, -25), c['light'])
    for pts in ([(-15.5, 11), (-16, 15.5), (-14, 20)], [(16, 11), (16, 15), (14, 19)], [(0, 9.6), (-0.4, 11.6)]):
        s.stroke(pts, 1.75, c['shade'], (0.3, 0.6))
    # Yeux en points, sourcils bas.
    for x in (-6.4, 6.8):
        s.decal(ellipse(x, 13.6, 2.9, 3.3), s.ink)
        s.decal(ellipse(x + 0.2, 13.4, 2, 2.4), c['eye'])


# ------------------------------------------------------------------ Catalogue

# id : (dessin, largeur PNG, hauteur PNG, worldWidth, pivot) ; valeurs du § 6 de la bible.
SPRITES = {
    'boat': (draw_boat, 512, 320, 260, (0.5, 0.672)),
    'clam_closed': (lambda s: draw_clam(s, 'closed'), 256, 256, 84, (0.5, 0.92)),
    'clam_half': (lambda s: draw_clam(s, 'half'), 256, 256, 84, (0.5, 0.92)),
    'clam_open': (lambda s: draw_clam(s, 'open'), 256, 256, 84, (0.5, 0.92)),
    'chest_closed': (lambda s: draw_chest(s, False), 256, 256, 84, (0.5, 0.92)),
    'chest_open': (lambda s: draw_chest(s, True), 256, 256, 84, (0.5, 0.92)),
    'mine': (draw_mine, 256, 256, 72, (0.5, 0.47)),
    'pearl_white': (lambda s: draw_pearl(s, 'white'), 128, 128, 34, (0.5, 0.5)),
    'pearl_blue': (lambda s: draw_pearl(s, 'blue'), 128, 128, 34, (0.5, 0.5)),
    'pearl_gold': (lambda s: draw_pearl(s, 'gold'), 128, 128, 34, (0.5, 0.5)),
    'pearl_black': (lambda s: draw_pearl(s, 'black'), 128, 128, 34, (0.5, 0.5)),
    'pearl_mythic': (lambda s: draw_pearl(s, 'mythic'), 128, 128, 34, (0.5, 0.5)),
    'shark': (draw_shark, 512, 256, 190, (0.5, 0.53)),
    'anglerfish': (draw_anglerfish, 384, 288, 132, (0.5, 0.52)),
    'jellyfish': (draw_jellyfish, 256, 256, 78, (0.5, 0.5)),
}
CREATURE_LIGHT = (0.0, 0.87, 0.49)   # ombre sous le ventre : le miroir reste juste
INKS = {
    'boat': 'PROPS.boat', 'clam': 'PROPS.clam', 'chest': 'PROPS.chest', 'mine': 'PROPS.mine',
    'pearl': 'LOOT', 'shark': 'CREATURES.shark', 'anglerfish': 'CREATURES.anglerfish',
    'jellyfish': 'CREATURES.jellyfish'
}


def make(name, tmp):
    draw, w, h, width, pivot = SPRITES[name]
    group, _, key = INKS[name.split('_')[0]].partition('.')
    ink = THEME[group][key or name.split('_')[1]]['ink']
    studio = Studio(width, ink, CREATURE_LIGHT if group == 'CREATURES' else (-0.33, 0.82, 0.46))
    options = draw(studio) or {}
    return studio.render(w, h, pivot, tmp, **options)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = os.path.join(ROOT, 'assets')
    if '--out' in argv:
        at = argv.index('--out')
        out = os.path.abspath(argv[at + 1])
        del argv[at:at + 2]
    unknown = [a for a in argv if a not in SPRITES]
    if unknown:
        sys.exit('Identifiants inconnus : %s. Choix : %s' % (', '.join(unknown), ', '.join(SPRITES)))
    os.makedirs(os.path.join(out, 'sprites'), exist_ok=True)
    manifest_path = os.path.join(out, 'manifest.json')
    try:
        with open(manifest_path, encoding='utf-8') as fh:
            entries = json.load(fh)['sprites']
    except (OSError, ValueError, KeyError):
        entries = {}
    start = time.time()
    with tempfile.TemporaryDirectory() as tmp:
        for name in argv or SPRITES:
            t0 = time.time()
            image = make(name, tmp)
            path = os.path.join(out, 'sprites', name + '.png')
            write_png(path, image)
            _, w, h, width, pivot = SPRITES[name]
            entries[name] = {'file': 'sprites/%s.png' % name, 'w': w, 'h': h,
                             'pivot': list(pivot), 'worldWidth': width}
            ys, xs = np.nonzero(image[..., 3] > 0.02)
            slack = min(xs.min() / w, 1 - (xs.max() + 1) / w, ys.min() / h, 1 - (ys.max() + 1) / h)
            print('SPRITE %-13s %3dx%-3d %5.1f Ko %4.1f s marge %.1f %%%s' % (
                name, w, h, os.path.getsize(path) / 1024, time.time() - t0, slack * 100,
                '' if slack >= MARGIN - 0.002 else '  <-- trop juste'))
    ordered = {k: entries[k] for k in SPRITES if k in entries}
    with open(manifest_path, 'w', encoding='utf-8') as fh:
        rows = ',\n'.join('    %s: %s' % (json.dumps(k), json.dumps(v)) for k, v in ordered.items())
        fh.write('{\n  "version": 1,\n  "sprites": {\n%s\n  }\n}\n' % rows)
    print('TOTAL %d sprites, %.1f s' % (len(argv or SPRITES), time.time() - start))


if __name__ == '__main__':
    main()
