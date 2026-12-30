
import os
import time
from pathlib import Path

from dotenv import load_dotenv
from google import genai

# Load environment variables from backend/.env
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_PATH)

# Read Gemini credentials securely
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv(
    "GEMINI_MODEL",
    "gemini-2.5-flash"
)


def generate_gemini_response(prompt: str) -> str:

    if not GEMINI_API_KEY:
        raise ValueError(
            "Gemini API key is missing. "
            "Please configure GEMINI_API_KEY in .env."
        )

    if not prompt or not prompt.strip():
        raise ValueError("Prompt cannot be empty.")

    try:
        client = genai.Client(api_key=GEMINI_API_KEY)

        for attempt in range(3):
            try:
                response = client.models.generate_content(
                    model=GEMINI_MODEL,
                    contents=prompt
                )

                answer = response.text

                if not answer or not answer.strip():
                    raise RuntimeError(
                        "Gemini returned an empty response."
                    )

                return answer.strip()

            except Exception as error:

                error_message = str(error).upper()

                if (
                    ("503" in error_message or
                     "UNAVAILABLE" in error_message)
                    and attempt < 2
                ):
                    wait_time = 2 ** (attempt + 1)

                    print(
                        f"Gemini is busy. "
                        f"Retrying in {wait_time} seconds..."
                    )

                    time.sleep(wait_time)

                else:
                    # Never print raw API exceptions
                    print(
                        "Gemini API Error: "
                        "Unable to generate AI response."
                    )

                    raise RuntimeError(
                        "Gemini is currently unavailable. "
                        "Please try again later."
                    ) from error

    except RuntimeError:
        raise

    except Exception:
        print(
            "Gemini API Error: "
            "Client initialization failed."
        )

        raise RuntimeError(
            "Unable to initialize Gemini. "
            "Please check your configuration."
        )
