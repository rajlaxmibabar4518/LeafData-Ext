import csv
import os


def load_errors(data, file_path):

    if not data:
        return 0

    os.makedirs(
        os.path.dirname(file_path) or ".",
        exist_ok=True
    )

    fieldnames = set()

    for record in data:
        fieldnames.update(record.keys())

    fieldnames = list(fieldnames)

    with open(
        file_path,
        "w",
        newline="",
        encoding="utf-8"
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=fieldnames
        )

        writer.writeheader()

        for record in data:
            writer.writerow(record)

    return len(data)