import logging
from pathlib import Path


# Create logs folder
PROJECT_ROOT = Path(__file__).resolve().parent
LOG_FOLDER = PROJECT_ROOT / "logs"
LOG_FOLDER.mkdir(exist_ok=True)

# Log file
LOG_FILE = LOG_FOLDER / "pipeline.log"


# Configure logging
logging.basicConfig(
    filename=LOG_FILE,
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s"
)


logger = logging.getLogger("leafdata")