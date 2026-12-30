
from pathlib import Path


IMAGE_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".gif",
    ".bmp",
    ".webp",
    ".tiff"
}

VIDEO_EXTENSIONS = {
    ".mp4",
    ".avi",
    ".mov",
    ".mkv",
    ".wmv",
    ".flv",
    ".webm"
}


def classify_file(file_info):

    extension = Path(
        file_info["file_name"]
    ).suffix.lower()

    if extension in IMAGE_EXTENSIONS:
        file_type = "image"

    elif extension in VIDEO_EXTENSIONS:
        file_type = "video"

    else:
        file_type = "other"

    return {
        **file_info,
        "file_type": file_type
    }


def classify_files(files):

    classified_files = []

    for file_info in files:

        classified = classify_file(file_info)

        classified_files.append(classified)

    return classified_files
