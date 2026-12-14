# Everything an item's script may use. What isn't here is turned away, so a
# trick nobody thought of is turned away too. If good scripts keep failing on
# something harmless, add it here.
#
# Never add: anything with a file path, `format` (text like "{0.__class__}" can
# read hidden attributes), or a part of Blender that runs code from text
# (drivers, text blocks, handlers).

import math


def words(text: str) -> frozenset[str]:
    return frozenset(text.split())


# The parts of each module, written as a tree: bpy -> ops -> mesh -> the names.
# A script has to write a path out in full, down to a name at the end of it.
MODULES = {
    "bpy": {
        "context": words("active_object object selected_objects scene collection view_layer"),
        "data": words("objects meshes materials curves collections"),
        "types": words("Object Mesh Material Curve Collection"),
        "ops": {
            "mesh": words("""
                primitive_cube_add primitive_uv_sphere_add primitive_ico_sphere_add primitive_cylinder_add
                primitive_cone_add primitive_torus_add primitive_plane_add primitive_circle_add primitive_grid_add
                select_all select_mode extrude_region_move extrude_region_shrink_fatten inset bevel subdivide
                normals_make_consistent remove_doubles fill delete edge_face_add bridge_edge_loops
                faces_shade_smooth faces_shade_flat
            """),
            "object": words("""
                empty_add select_all shade_smooth shade_flat shade_smooth_by_angle join parent_set transform_apply
                modifier_add modifier_apply mode_set origin_set convert duplicate delete
            """),
            "curve": words("""
                primitive_bezier_curve_add primitive_bezier_circle_add primitive_nurbs_curve_add
                primitive_nurbs_circle_add primitive_nurbs_path_add
            """),
            "transform": words("translate rotate resize"),
        },
    },
    "bmesh": {
        "new": None,
        "types": words("BMesh BMVert BMEdge BMFace BMLoop"),
        "ops": words("""
            create_cube create_uvsphere create_icosphere create_cone create_circle create_grid
            extrude_face_region extrude_edge_only extrude_discrete_faces extrude_vert_indiv
            translate rotate scale transform mirror duplicate symmetrize spin solidify
            bevel subdivide_edges inset_region inset_individual remove_doubles smooth_vert convex_hull
            recalc_face_normals reverse_faces triangulate join_triangles bisect_plane poke
            bridge_loops contextual_create holes_fill edgenet_fill triangle_fill
            delete dissolve_verts dissolve_edges dissolve_faces dissolve_limit
        """),
    },
    "mathutils": words("Vector Matrix Euler Quaternion Color"),
    "math": frozenset(name for name in dir(math) if not name.startswith("_")),
    "random": words("random uniform randint randrange choice choices sample shuffle gauss seed Random"),
}

# Python's own functions. Every other one (open, eval, getattr...) is refused,
# even as the name of something the script makes itself.
BUILTINS = words("""
    abs all any bool dict divmod enumerate filter float frozenset int isinstance len list map max min next iter pow
    print range reversed round set slice sorted str sum tuple zip
    Exception AttributeError IndexError KeyError RuntimeError StopIteration TypeError ValueError ZeroDivisionError
""")

# What may come after a dot, on anything that isn't a module.
ATTRIBUTES = words("""
    new remove clear get items keys values append extend insert pop index count copy sort reverse update add
    join split strip upper lower startswith endswith replace link unlink

    name data parent children location rotation_euler rotation_mode rotation_quaternion scale dimensions delta_location
    matrix_world matrix_local matrix_basis matrix_parent_inverse bound_box type hide_render
    select_set select_get select active objects collection cursor empty_display_type empty_display_size
    material_slots materials material material_index active_material modifiers vertex_groups weight

    use_nodes node_tree nodes inputs outputs default_value diffuse_color roughness metallic use_backface_culling

    vertices edges polygons faces verts loops co normal use_smooth loop_indices area center
    from_pydata validate shade_smooth shade_flat foreach_set foreach_get
    ensure_lookup_table index_update normal_update to_mesh from_mesh free transform
    link_faces link_edges link_verts link_loops other_vert calc_center_median calc_area calc_length is_boundary smooth edge vert face

    splines bezier_points points handle_left handle_right handle_left_type handle_right_type
    bevel_depth bevel_resolution bevel_factor_start bevel_factor_end bevel_mode bevel_object taper_object extrude
    fill_mode resolution_u resolution_v render_resolution_u twist_mode use_fill_caps
    use_cyclic_u use_cyclic_v use_endpoint_u use_endpoint_v use_bezier_u order_u order_v radius tilt

    width segments limit_method angle_limit profile offset_type harden_normals affect use_clamp_overlap miter_outer miter_inner
    levels render_levels subdivision_type quality thickness offset use_even_offset use_rim use_quality_normals
    use_axis use_bisect_axis use_clip use_mirror_merge merge_threshold mirror_object
    count fit_type fit_length use_relative_offset relative_offset_displace use_constant_offset constant_offset_displace
    use_object_offset offset_object use_merge_vertices
    object operation solver factor iterations angle deform_method deform_axis origin strength mid_level
    keep_sharp mode ratio use_collapse_triangulate screw_offset axis steps render_steps use_merge_normals
    voxel_size octree_depth use_smooth_shade wrap_method wrap_mode target show_viewport show_render

    x y z w r g b h s v xyz xy xz yz length length_squared
    normalize normalized dot cross lerp slerp angle rotation_difference to_track_quat to_matrix to_euler to_quaternion
    to_3x3 to_4x4 to_translation to_scale to_tuple rotate invert inverted transpose transposed decompose project reflect
    Rotation Translation Scale Diagonal Identity
    random uniform randint randrange choice choices sample shuffle gauss seed
""")
