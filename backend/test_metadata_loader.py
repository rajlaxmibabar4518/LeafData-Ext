
from unstructured.file_extractor import extract_files
from unstructured.file_classifier import classify_files
from unstructured.file_router import route_files
from unstructured.file_storage import transfer_files
from unstructured.metadata_loader import save_file_metadata


# Extract files
files = extract_files("source_files")

# Classify files
classified_files = classify_files(files)

# Route files
routed_files = route_files(
    classified_files,
    "storage"
)

# Transfer files
transfer_result = transfer_files(routed_files)

# Save metadata for successfully transferred files
metadata_result = save_file_metadata(
    transfer_result["transferred_files"]
)

print("\nMetadata Storage Results")
print("------------------------")

print("Total metadata saved:", metadata_result["total_saved"])
print("Database:", metadata_result["database"])
print("Collection:", metadata_result["collection"])
