
from unstructured.file_extractor import extract_files
from unstructured.file_classifier import classify_files
from unstructured.file_router import route_files


source_folder = "source_files"
storage_folder = "storage"


# Step 1: Extract files
files = extract_files(source_folder)

# Step 2: Classify files
classified_files = classify_files(files)

# Step 3: Route files
routed_files = route_files(
    classified_files,
    storage_folder
)


print("\nFile Routing Results")
print("--------------------")

for file in routed_files:

    print("Name:", file["file_name"])
    print("Type:", file["file_type"])
    print("Destination:", file["destination_folder"])
    print("--------------------")

print("Total routed:", len(routed_files))
