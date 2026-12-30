
from unstructured.file_extractor import extract_files
from unstructured.file_classifier import classify_files


source_folder = "source_files"

files = extract_files(source_folder)

classified_files = classify_files(files)

print("\nFile Classification Results")
print("---------------------------")

for file in classified_files:

    print("Name:", file["file_name"])
    print("Type:", file["file_type"])
    print("Extension:", file["extension"])
    print("---------------------------")

print("Total classified:", len(classified_files))
