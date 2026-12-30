
from pathlib import Path


def extract_files(source_folder, file_names):

    source_path = Path(source_folder)

    # Check whether source folder exists
    if not source_path.exists():
        raise FileNotFoundError(
            f"Source folder does not exist: {source_folder}"
        )

    if not source_path.is_dir():
        raise ValueError(
            "Source path must be a directory."
        )

    if not file_names:
        raise ValueError(
            "No filenames provided for extraction."
        )

    extracted_files = []

    # Extract only the files uploaded in the current batch
    for file_name in file_names:

        # Prevent directory traversal
        safe_name = Path(file_name).name

        if safe_name != file_name or safe_name in ("", ".", ".."):
            continue

        file_path = source_path / safe_name

        if not file_path.is_file():
            continue

        try:

            file_info = {
                "file_name": file_path.name,
                "file_path": str(file_path.resolve()),
                "extension": file_path.suffix.lower(),
                "file_size": file_path.stat().st_size
            }

            extracted_files.append(file_info)

        except OSError:
            continue

    return extracted_files
