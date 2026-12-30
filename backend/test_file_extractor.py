
from unstructured.file_extractor import extract_files

source_folder = "source_files"

try:

    files = extract_files(source_folder)

    print("\nFile Extraction Results")
    print("-----------------------")

    for file in files:
        print("Name:", file["file_name"])
        print("Extension:", file["extension"])
        print("Size:", file["file_size"], "bytes")
        print("Path:", file["file_path"])
        print("-----------------------")

    print("Total files extracted:", len(files))

except Exception as error:
    print("Extraction failed:", error)
