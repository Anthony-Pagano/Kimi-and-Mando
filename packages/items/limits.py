# Every number the item maker works with, in one place.

LIMITS = {
    # The script. The example is about 2,700 characters.
    "script_characters": 20_000,
    "problems_listed": 10,
    # How long Blender may take for one item, in seconds: the script, the export and the picture.
    "blender_seconds": 75,
    # The memory Blender may take, in MB. The example takes about 950.
    "blender_megabytes": 2_000,
    # The shape
    "triangles": 6_000,
    "smallest": 0.1,  # metres, along its longest side
    "biggest": 2.5,  # metres, along its longest side
    "gap": 0.02,  # metres between two parts that nobody would notice in the flat
    # The picture, in pixels (it's square), and how carefully it's drawn: more is smoother and slower.
    "picture_pixels": 512,
    "picture_samples": 32,
    # The biggest files that may come out, in bytes
    "glb_bytes": 1_000_000,
    "picture_bytes": 1_000_000,
    # The longest explanation sent back, in characters
    "error_characters": 1_500,
}
