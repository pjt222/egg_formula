"""
Blender script: Egg parameter exploration video.

Renders a smooth animation sweeping through the Narushin et al. (2021)
universal egg formula parameters, then showcases UAP-like shapes
(disk, sphere, tic-tac, teardrop).

Usage:
    blender --background --python blender/egg_param_video.py -- --preview
    blender --background --python blender/egg_param_video.py -- --final
    blender --background --python blender/egg_param_video.py -- --test
"""

import math
import sys
import os
import time
from datetime import datetime

import bpy
import bmesh
from mathutils import Vector

# ---------------------------------------------------------------------------
# 1. Egg formula — Python port of js/egg-formula.js
# ---------------------------------------------------------------------------

def term1(x, L, w, B):
    """Half-breadth as a function of x."""
    numerator = L * L - 4 * x * x
    denominator = L * L + 8 * w * x + 4 * w * w
    if abs(denominator) < 1e-15:
        return 0
    return (B / 2) * math.sqrt(max(0, numerator / denominator))


def term21(L, w, B, DL4):
    """Asymmetry constant (independent of x)."""
    a = math.sqrt(5.5 * L * L + 11 * L * w + 4 * w * w)
    b = math.sqrt(L * L + 2 * w * L + 4 * w * w)
    numerator = a * (math.sqrt(3) * B * L - 2 * DL4 * b)
    denominator = math.sqrt(3) * B * L * (a - 2 * b)
    if abs(denominator) < 1e-15:
        return 0
    return numerator / denominator


def term22(x, L, w):
    """Asymmetry function of x."""
    numerator = L * (L * L + 8 * w * x + 4 * w * w)
    denominator = (
        2 * (L - 2 * w) * x * x
        + (L * L + 8 * L * w - 4 * w * w) * x
        + 2 * L * w * w
        + L * L * w
        + L * L * L
    )
    if abs(denominator) < 1e-15:
        return 0
    ratio = numerator / denominator
    return 1 - math.sqrt(max(0, ratio))


def egg_profile(L, w, B, DL4, resolution=0.02):
    """Compute 2D egg cross-section. Returns list of (x, y) tuples."""
    points = []
    step = L * resolution
    t21 = term21(L, w, B, DL4)
    x = -L / 2
    while x <= L / 2 + 1e-10:
        clamped_x = min(x, L / 2)
        t1 = term1(clamped_x, L, w, B)
        t22 = term22(clamped_x, L, w)
        t2 = 1 - t21 * t22
        y = t1 * t2
        if math.isnan(y) or y < 0:
            y = 0
        points.append((clamped_x, y))
        x += step
    return points


# ---------------------------------------------------------------------------
# 2. Mesh builder + vertex colors
# ---------------------------------------------------------------------------

SPIN_STEPS = 48  # angular resolution for surface of revolution
TARGET_SIZE = 3.3  # normalized bounding half-size (fits all shapes with margin)

# Viridis colormap — 9 control points sampled at t=0, 0.125, ..., 1.0
# Ported from js/palettes.js
VIRIDIS = [
    (68, 1, 84), (72, 36, 117), (65, 68, 135), (53, 95, 141),
    (42, 120, 142), (33, 145, 140), (34, 168, 132), (122, 209, 81),
    (253, 231, 37),
]


def sample_viridis(t):
    """Sample viridis colormap at t in [0, 1]. Returns (r, g, b) in [0, 1]."""
    t = max(0.0, min(1.0, t))
    n = len(VIRIDIS) - 1
    idx = t * n
    lo = int(idx)
    hi = min(lo + 1, n)
    frac = idx - lo
    a, b = VIRIDIS[lo], VIRIDIS[hi]
    return (
        (a[0] + (b[0] - a[0]) * frac) / 255,
        (a[1] + (b[1] - a[1]) * frac) / 255,
        (a[2] + (b[2] - a[2]) * frac) / 255,
    )


def apply_viridis_vertex_colors(mesh):
    """Apply viridis vertex colors based on Z position (egg height axis)."""
    if not mesh.vertices:
        return

    # Create or get vertex color layer
    if not mesh.vertex_colors:
        mesh.vertex_colors.new(name="ViridisCol")
    color_layer = mesh.vertex_colors["ViridisCol"]

    # Find Z extent
    min_z = min(v.co.z for v in mesh.vertices)
    max_z = max(v.co.z for v in mesh.vertices)
    range_z = max_z - min_z if max_z > min_z else 1.0

    # Apply colors per loop (face corner)
    for poly in mesh.polygons:
        for loop_idx in poly.loop_indices:
            vert_idx = mesh.loops[loop_idx].vertex_index
            z = mesh.vertices[vert_idx].co.z
            t = (z - min_z) / range_z
            r, g, b = sample_viridis(t)
            color_layer.data[loop_idx].color = (r, g, b, 1.0)


def build_egg_mesh(obj, L, w, B, DL4):
    """Rebuild the egg mesh in-place from parameters."""
    profile = egg_profile(L, w, B, DL4)

    # Find max extent for normalization
    max_x = max(abs(p[0]) for p in profile)
    max_y = max(p[1] for p in profile)
    max_extent = max(max_x, max_y, 0.001)
    scale_factor = TARGET_SIZE / max_extent

    # Build mesh via bmesh
    bm = bmesh.new()

    # Create profile edges (in XZ plane: x=radius, z=height)
    verts = []
    for px, py in profile:
        v = bm.verts.new((py * scale_factor, 0, px * scale_factor))
        verts.append(v)
    bm.verts.ensure_lookup_table()

    for i in range(len(verts) - 1):
        bm.edges.new((verts[i], verts[i + 1]))
    bm.edges.ensure_lookup_table()

    # Spin around Z axis (egg length axis)
    bmesh.ops.spin(
        bm,
        geom=bm.edges[:] + bm.verts[:],
        angle=math.radians(360),
        steps=SPIN_STEPS,
        axis=(0, 0, 1),
        cent=(0, 0, 0),
    )

    # Remove doubles from spin seam
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.001)

    # Recalculate normals
    bm.normal_update()

    # Write to mesh
    mesh = obj.data
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    # Apply viridis vertex colors (used by viridis material)
    apply_viridis_vertex_colors(mesh)


# ---------------------------------------------------------------------------
# 3. Scene setup
# ---------------------------------------------------------------------------

EGG_COLOR = (0.902, 0.494, 0.133, 1.0)  # #e67e22
CYAN_ACCENT = (0, 0.941, 1.0, 1.0)  # #00f0ff
BG_COLOR = (0.039, 0.039, 0.059)  # #0a0a0f


def clear_scene():
    """Remove all default objects."""
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()


def create_viridis_material():
    """Material that reads vertex colors (viridis palette applied to mesh)."""
    mat = bpy.data.materials.new("ViridisEgg")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.3
    bsdf.inputs["Metallic"].default_value = 0.05

    # Vertex Color node → Base Color
    vcol = nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "ViridisCol"
    links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    return mat


def create_iridescent_material():
    """Mother-of-pearl / nacre effect matching iridescent.js from the web app.

    Warm white base with subtle view-dependent color shifts — pink/gold when
    facing the camera, cool blue/violet at glancing angles.  Mimics thin-film
    interference on a pearlescent shell surface.
    """
    mat = bpy.data.materials.new("IridescentEgg")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    bsdf = nodes.get("Principled BSDF")

    # --- Warm white/cream base (matches iridescent.js color 0xf8f0e8) ---
    base_color = (0.973, 0.941, 0.910, 1.0)

    # --- Fresnel-driven nacre tint: subtle color shift by viewing angle ---
    layer_weight = nodes.new("ShaderNodeLayerWeight")
    layer_weight.inputs["Blend"].default_value = 0.35

    # Soft nacre ColorRamp: warm pink/gold (facing) → cool violet/blue (edge)
    nacre_ramp = nodes.new("ShaderNodeValToRGB")
    nacre_ramp.color_ramp.interpolation = "LINEAR"
    stops = nacre_ramp.color_ramp.elements
    stops[0].position = 0.0
    stops[0].color = (1.0, 0.92, 0.88, 1.0)    # warm pink-white (facing)
    stops[1].position = 1.0
    stops[1].color = (0.65, 0.55, 0.85, 1.0)   # soft violet (glancing)
    s1 = nacre_ramp.color_ramp.elements.new(0.25)
    s1.color = (1.0, 0.95, 0.82, 1.0)          # gold tint
    s2 = nacre_ramp.color_ramp.elements.new(0.50)
    s2.color = (0.88, 0.95, 0.92, 1.0)         # soft green/teal
    s3 = nacre_ramp.color_ramp.elements.new(0.75)
    s3.color = (0.75, 0.82, 0.95, 1.0)         # cool blue

    links.new(layer_weight.outputs["Fresnel"], nacre_ramp.inputs["Fac"])

    # --- Subtle height variation for spatial interest ---
    tex_coord = nodes.new("ShaderNodeTexCoord")
    separate = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tex_coord.outputs["Object"], separate.inputs["Vector"])

    # Gentle height tint: barely-there warm/cool shift along the egg
    height_ramp = nodes.new("ShaderNodeValToRGB")
    height_ramp.color_ramp.interpolation = "LINEAR"
    hs = height_ramp.color_ramp.elements
    hs[0].position = 0.0
    hs[0].color = (0.95, 0.88, 0.92, 1.0)    # faint rose at bottom
    hs[1].position = 1.0
    hs[1].color = (0.90, 0.95, 0.98, 1.0)    # faint ice-blue at top

    links.new(separate.outputs["Z"], height_ramp.inputs["Fac"])

    # Mix Fresnel nacre with height tint (Fresnel dominates)
    mix_color = nodes.new("ShaderNodeMixRGB")
    mix_color.blend_type = "OVERLAY"
    mix_color.inputs["Fac"].default_value = 0.4
    links.new(nacre_ramp.outputs["Color"], mix_color.inputs["Color1"])
    links.new(height_ramp.outputs["Color"], mix_color.inputs["Color2"])

    # Feed into Principled BSDF
    links.new(mix_color.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.15
    bsdf.inputs["Metallic"].default_value = 0.2
    # Coat for pearlescent gloss (Blender 4.0 naming)
    try:
        bsdf.inputs["Coat Weight"].default_value = 0.8
        bsdf.inputs["Coat Roughness"].default_value = 0.1
    except KeyError:
        pass

    return mat


# Material slot indices
MAT_VIRIDIS = 0
MAT_IRIDESCENT = 1


def create_egg_object():
    """Create an empty mesh object with both viridis and iridescent materials."""
    mesh = bpy.data.meshes.new("EggMesh")
    obj = bpy.data.objects.new("Egg", mesh)
    bpy.context.collection.objects.link(obj)

    # Slot 0: viridis (default for parameter sweeps)
    viridis_mat = create_viridis_material()
    obj.data.materials.append(viridis_mat)

    # Slot 1: iridescent (for UAP gallery)
    iridescent_mat = create_iridescent_material()
    obj.data.materials.append(iridescent_mat)

    obj.active_material_index = MAT_VIRIDIS

    # Smooth shading
    for poly in obj.data.polygons:
        poly.use_smooth = True

    return obj


def set_egg_material(obj, use_iridescent):
    """Switch between viridis and iridescent material for all faces."""
    mat_index = MAT_IRIDESCENT if use_iridescent else MAT_VIRIDIS
    for poly in obj.data.polygons:
        poly.material_index = mat_index


def setup_camera():
    """Create and position camera."""
    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = 50
    cam_obj = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    # Position: 3/4 view, slightly elevated, pulled back for framing
    cam_obj.location = (14, -14, 9)

    # Track to origin
    constraint = cam_obj.constraints.new(type="TRACK_TO")
    target = bpy.data.objects.new("CamTarget", None)
    target.location = (0, 0, 0)
    bpy.context.collection.objects.link(target)
    constraint.target = target
    constraint.track_axis = "TRACK_NEGATIVE_Z"
    constraint.up_axis = "UP_Y"

    return cam_obj


def setup_lights():
    """Three-point lighting."""
    # Key light
    key_data = bpy.data.lights.new("KeyLight", type="AREA")
    key_data.energy = 200
    key_data.size = 5
    key_data.color = (1.0, 0.98, 0.95)
    key_obj = bpy.data.objects.new("KeyLight", key_data)
    key_obj.location = (6, -4, 8)
    key_obj.rotation_euler = (math.radians(45), 0, math.radians(30))
    bpy.context.collection.objects.link(key_obj)

    # Fill light
    fill_data = bpy.data.lights.new("FillLight", type="AREA")
    fill_data.energy = 80
    fill_data.size = 4
    fill_data.color = (0.85, 0.9, 1.0)
    fill_obj = bpy.data.objects.new("FillLight", fill_data)
    fill_obj.location = (-5, -6, 3)
    fill_obj.rotation_euler = (math.radians(60), 0, math.radians(-40))
    bpy.context.collection.objects.link(fill_obj)

    # Rim light
    rim_data = bpy.data.lights.new("RimLight", type="AREA")
    rim_data.energy = 120
    rim_data.size = 3
    rim_data.color = (0.7, 0.85, 1.0)
    rim_obj = bpy.data.objects.new("RimLight", rim_data)
    rim_obj.location = (-3, 5, 6)
    rim_obj.rotation_euler = (math.radians(30), 0, math.radians(150))
    bpy.context.collection.objects.link(rim_obj)

    return key_obj, fill_obj, rim_obj


def setup_world():
    """Set dark background."""
    world = bpy.data.worlds.get("World")
    if not world:
        world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg_node = world.node_tree.nodes.get("Background")
    if bg_node:
        bg_node.inputs["Color"].default_value = (*BG_COLOR, 1.0)
        bg_node.inputs["Strength"].default_value = 0.3


# ---------------------------------------------------------------------------
# 4. Text overlay (HUD)
# ---------------------------------------------------------------------------

FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"


def setup_hud():
    """Configure render stamp overlay for parameter display."""
    scene = bpy.context.scene
    scene.render.use_stamp = True
    scene.render.use_stamp_note = True
    scene.render.stamp_note_text = "L=8.00  w=7.00  B=3.50  DL4=5.00"
    scene.render.stamp_font_size = 24
    scene.render.stamp_foreground = (0, 0.94, 1, 1)  # cyan
    scene.render.stamp_background = (0, 0, 0, 0.6)  # semi-transparent black
    # Disable default stamps we don't need
    scene.render.use_stamp_date = False
    scene.render.use_stamp_time = False
    scene.render.use_stamp_render_time = False
    scene.render.use_stamp_frame = False
    scene.render.use_stamp_scene = False
    scene.render.use_stamp_memory = False
    scene.render.use_stamp_hostname = False
    scene.render.use_stamp_camera = False
    scene.render.use_stamp_lens = False
    scene.render.use_stamp_filename = False
    scene.render.use_stamp_marker = False


def update_text(L, w, B, DL4, frame):
    """Update stamp text for the current frame."""
    phase_label, shape_label = get_labels(frame)
    parts = [f"L={L:.2f}  w={w:.2f}  B={B:.2f}  DL4={DL4:.2f}"]
    if phase_label:
        parts.append(f"  |  {phase_label}")
    if shape_label:
        parts.append(f"  —  {shape_label}")
    bpy.context.scene.render.stamp_note_text = "".join(parts)


# ---------------------------------------------------------------------------
# 5. Animation timeline
# ---------------------------------------------------------------------------

DEFAULTS = {"L": 8.0, "w": 7.0, "B": 3.5, "DL4": 5.0}
FPS = 24

# Timeline: each segment is (start, end, type, config)
#
# "cycle" type smoothly sweeps one parameter through a list of values
# (default → min → max → default) with no jumps.  Each value is evenly
# spaced in time with smoothstep interpolation between neighbours.
#
# 10s per cycle (240 frames) + 3s pause (72 frames) between cycles.

TIMELINE = [
    (1, 72, "hold", None),                                                # intro 3s
    (73, 312, "cycle", {"param": "L", "values": [8, 2, 16, 8]}),         # L cycle 10s
    (313, 384, "hold", None),                                             # pause 3s
    (385, 624, "cycle", {"param": "w", "values": [7, 2, 14, 7]}),        # w cycle 10s
    (625, 696, "hold", None),                                             # pause 3s
    (697, 936, "cycle", {"param": "B", "values": [3.5, 1, 8, 3.5]}),     # B cycle 10s
    (937, 1008, "hold", None),                                            # pause 3s
    (1009, 1248, "cycle", {"param": "DL4", "values": [5, 1, 8, 5]}),     # DL4 cycle 10s
    (1249, 1320, "hold", None),                                           # outro 3s
]

TOTAL_FRAMES = 1320


# ---------------------------------------------------------------------------
# 6. Parameter interpolation
# ---------------------------------------------------------------------------

def smoothstep(t):
    """Hermite smoothstep: 3t² - 2t³."""
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    """Linear interpolation."""
    return a + (b - a) * t


def interpolate_values(values, t):
    """Smoothly interpolate through a list of values at parameter t ∈ [0, 1].

    Values are evenly spaced in t.  Smoothstep easing is applied between
    each pair of adjacent values for a fluid, jerk-free motion.
    """
    n = len(values) - 1
    if n <= 0:
        return values[0]
    idx = t * n
    lo = min(int(idx), n - 1)
    frac = idx - lo
    return lerp(values[lo], values[lo + 1], smoothstep(frac))


def get_params(frame):
    """Compute (L, w, B, DL4) for a given frame number."""
    for start, end, seg_type, config in TIMELINE:
        if start <= frame <= end:
            if seg_type == "hold":
                return dict(DEFAULTS)

            elif seg_type == "cycle":
                t = (frame - start) / max(1, end - start)
                result = dict(DEFAULTS)
                result[config["param"]] = interpolate_values(config["values"], t)
                return result

    return dict(DEFAULTS)


PARAM_NAMES = {
    "L": "L (egg length)",
    "w": "w (axis shift)",
    "B": "B (maximum breadth)",
    "DL4": "DL4 (diameter at L/4)",
}


def get_labels(frame):
    """Return (phase_label, shape_label) for a given frame."""
    for start, end, seg_type, config in TIMELINE:
        if start <= frame <= end:
            if seg_type == "cycle":
                return f"Varying: {PARAM_NAMES.get(config['param'], config['param'])}", ""
            elif seg_type == "hold":
                if frame <= 72:
                    return "Egg Shape Formula", "Narushin et al. 2021"
                if frame >= 1249:
                    return "Egg Shape Formula", ""
                return "Parameter Exploration", ""

    return "Egg Shape Formula", ""


# ---------------------------------------------------------------------------
# 7. Frame handler
# ---------------------------------------------------------------------------

def make_frame_handler(egg_obj):
    """Create a frame-change handler closure."""

    def on_frame_change(scene):
        frame = scene.frame_current
        params = get_params(frame)
        L, w, B, DL4 = params["L"], params["w"], params["B"], params["DL4"]

        build_egg_mesh(egg_obj, L, w, B, DL4)

        # Re-apply smooth shading after mesh rebuild
        for poly in egg_obj.data.polygons:
            poly.use_smooth = True

        # Viridis only (no UAP gallery)
        set_egg_material(egg_obj, False)

        update_text(L, w, B, DL4, frame)

    return on_frame_change


# ---------------------------------------------------------------------------
# 8. Render config
# ---------------------------------------------------------------------------

def configure_render(mode="preview"):
    """Set render settings. EEVEE uses GPU natively via OpenGL."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = TOTAL_FRAMES

    if mode == "preview":
        scene.render.resolution_x = 1920
        scene.render.resolution_y = 1080
        scene.eevee.taa_render_samples = 32
    else:
        scene.render.resolution_x = 3840
        scene.render.resolution_y = 2160
        scene.eevee.taa_render_samples = 64

    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
    scene.render.ffmpeg.audio_codec = "NONE"

    # Timestamped output folder: output/YYYYMMDD_HHMMSS_<mode>/
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    run_dir = os.path.join(
        os.path.dirname(os.path.dirname(__file__)), "output", f"{timestamp}_{mode}"
    )
    os.makedirs(run_dir, exist_ok=True)
    scene.render.filepath = os.path.join(run_dir, f"egg_params_{mode}.mp4")

    # Store run_dir on scene for single-frame renders
    scene["run_dir"] = run_dir

    # Film transparent off — use world background
    scene.render.film_transparent = False


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def run_test():
    """Validate the formula port against known values."""
    profile = egg_profile(8, 7, 3.5, 5, resolution=0.02)
    max_y = max(p[1] for p in profile)
    print(f"[TEST] Default profile: {len(profile)} points, max_y = {max_y:.4f}")
    assert abs(max_y - 2.7112) < 0.05, f"max_y {max_y} != expected ~2.7112"

    # Test UAP shapes don't produce degenerate geometry
    for name, params in UAP_SHAPES.items():
        profile = egg_profile(params["L"], params["w"], params["B"], params["DL4"])
        max_y = max(p[1] for p in profile)
        print(f"[TEST] {name}: {len(profile)} points, max_y = {max_y:.4f}")
        assert max_y > 0, f"{name} produced flat profile"

    print("[TEST] All tests passed!")


def main():
    # Parse CLI args (after --)
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    if "--test" in argv:
        run_test()
        return

    mode = "preview" if "--final" not in argv else "final"
    single_frame = None
    for arg in argv:
        if arg.startswith("--frame="):
            single_frame = int(arg.split("=")[1])

    print(f"[EGG] Mode: {mode}, Total frames: {TOTAL_FRAMES}")

    # Setup scene
    clear_scene()
    egg_obj = create_egg_object()
    build_egg_mesh(egg_obj, **DEFAULTS)

    # Apply smooth shading
    for poly in egg_obj.data.polygons:
        poly.use_smooth = True

    camera = setup_camera()
    setup_lights()
    setup_world()

    setup_hud()

    # Register frame handler
    handler = make_frame_handler(egg_obj)
    bpy.app.handlers.frame_change_post.append(handler)

    # Render config
    configure_render(mode)

    if single_frame is not None:
        # Render a single frame for testing
        run_dir = bpy.context.scene["run_dir"]
        bpy.context.scene.frame_set(single_frame)
        handler(bpy.context.scene)
        bpy.context.scene.render.filepath = os.path.join(
            run_dir, f"egg_frame_{single_frame:04d}.png",
        )
        bpy.context.scene.render.image_settings.file_format = "PNG"
        bpy.ops.render.render(write_still=True)
        print(f"[EGG] Rendered frame {single_frame} → {run_dir}")
    else:
        # Render full animation
        run_dir = bpy.context.scene["run_dir"]
        start_time = time.time()
        bpy.ops.render.render(animation=True)
        elapsed = time.time() - start_time
        print(f"[EGG] Render complete in {elapsed:.0f}s ({elapsed/60:.1f} min)")
        print(f"[EGG] Output: {run_dir}")


if __name__ == "__main__":
    main()
