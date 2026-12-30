
import shutil
from pathlib import Path


def transfer_file(file_info):

    source_path = Path(file_info["file_path"])

    destination_folder = Path(
        file_info["destination_folder"]
    )

    if not source_path.exists() or not source_path.is_file():
        raise FileNotFoundError(
            f"Source file not found: {source_path.name}"
        )

    destination_folder.mkdir(
        parents=True,
        exist_ok=True
    )

    # Generate migrated filename
    migrated_filename = (
        f"{source_path.stem}_migrated{source_path.suffix}"
    )

    destination_path = (
        destination_folder / migrated_filename
    )

    # Prevent accidental overwriting
    if destination_path.exists():
        raise FileExistsError(
            f"Migrated file already exists: {migrated_filename}"
        )

    # Copy actual file
    shutil.copy2(
        source_path,
        destination_path
    )

    return {
        **file_info,
        "original_filename": source_path.name,
        "migrated_filename": migrated_filename,
        "storage_path": str(destination_path.resolve()),
        "migration_status": "success"
    }


def transfer_files(files):

    transferred_files = []
    failed_files = []

    for file_info in files:

        try:
            result = transfer_file(file_info)
            transferred_files.append(result)

        except Exception as error:

            failed_files.append({
                "file_name": file_info.get("file_name"),
                "error": str(error),
                "migration_status": "failed"
            })

    return {
        "transferred_files": transferred_files,
        "failed_files": failed_files,
        "total_transferred": len(transferred_files),
        "total_failed": len(failed_files)
    }
