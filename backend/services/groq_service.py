
import os
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq

# Load environment variables from backend/.env
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_PATH)

# Read credentials securely from environment variables
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv(
    "GROQ_MODEL",
    "openai/gpt-oss-20b"
)


def generate_groq_response(prompt: str) -> str:

    # Check whether API key is configured
    if not GROQ_API_KEY:
        raise ValueError(
            "Groq API key is missing. "
            "Please configure GROQ_API_KEY in the .env file."
        )

    if not prompt or not prompt.strip():
        raise ValueError("Prompt cannot be empty.")

    try:
        # Initialize Groq client
        client = Groq(api_key=GROQ_API_KEY)

        # Generate AI response
        completion = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": """
You are the LeafData-Ext AI Assistant.

LeafData-Ext is a configurable data migration pipeline tool.

Help users with:
- MySQL and MongoDB
- Database migration
- Data extraction
- Data transformation
- Data validation
- Conditional routing
- CSV file generation
- Pipeline configuration

Response formatting rules:
1. Use Markdown headings for different sections.
2. Use Markdown tables when comparing information.
3. Use numbered lists for procedures.
4. Use bullet points for important points.
5. Use code blocks for code examples.
6. Keep explanations clear and beginner-friendly.
7. Do not invent database names, table names or column names.
8. Ask questions when migration requirements are incomplete.
9. Never claim that a pipeline has been configured or executed
   unless the backend confirms it.
10. Never claim to have accessed the user's database.
"""
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.3,
            max_completion_tokens=1500
        )

        # Verify response
        if not completion.choices:
            raise RuntimeError(
                "Groq returned no response choices."
            )

        message = completion.choices[0].message
        answer = message.content

        if not answer or not answer.strip():
            raise RuntimeError(
                "Groq returned an empty response. "
                "Please try again."
            )

        return answer.strip()

    except Exception as error:

        # Do not print raw API exceptions or credentials
        print(
            "Groq API Error: "
            "Unable to generate AI response."
        )

        raise RuntimeError(
            "Unable to generate a response from Groq. "
            "Please try again later."
        ) from error
