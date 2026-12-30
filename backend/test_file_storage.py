
from unstructured.file_extractor import extract_files
from unstructured.file_classifier import classify_files
from unstructured.file_router import route_files
from unstructured.file_storage import transfer_files


source_folder = "source_files"
storage_folder = "storage"

# 1. Extract
files = extract_files(source_folder)

# 2. Classify
classified_files = classify_files(files)

# 3. Route
routed_files = route_files(
    classified_files,
    storage_folder
)

# 4. Transfer actual files
result = transfer_files(routed_files)

print("\nFile Transfer Results")
print("---------------------")

print("Total transferred:", result["total_transferred"])
print("Total failed:", result["total_failed"])

for file in result["transferred_files"]:

    print("\nFile:", file["file_name"])
    print("Status:", file["migration_status"])
    print("Storage path:", file["storage_path"])

for file in result["failed_files"]:

    print("\nFailed file:", file["file_name"])
    print("Error:", file["error"])
