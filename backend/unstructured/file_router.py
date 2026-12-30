
from pathlib import Path


def route_file(file_info, storage_folder):

    file_type = file_info["file_type"]

    # Select destination based on file type
    if file_type == "image":
        destination_folder = Path(storage_folder) / "images"

    elif file_type == "video":
        destination_folder = Path(storage_folder) / "videos"

    else:
        destination_folder = Path(storage_folder) / "other"

    # Create destination folder if it does not exist
    destination_folder.mkdir(
        parents=True,
        exist_ok=True
    )

    return {
        **file_info,
        "destination_folder": str(
            destination_folder.resolve()
        )
    }


def route_files(files, storage_folder):

    routed_files = []

    for file_info in files:

        routed_file = route_file(
            file_info,
            storage_folder
        )

        routed_files.append(routed_file)

    return routed_files
