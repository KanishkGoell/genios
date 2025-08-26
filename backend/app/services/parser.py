import asyncio
import base64
import os
import json

# Assuming your ResumeParser class is in a file named 'resume_parser.py'
from .resume_parser import ResumeParser

# Replace with the path to your PDF file
pdf_file_path = "KanishkCV (1).pdf"
filename = os.path.basename(pdf_file_path)

async def main():
    if not os.path.exists(pdf_file_path):
        print(f"Error: The file '{pdf_file_path}' was not found.")
        return

    # Step 1 & 2: Read and encode the PDF file content
    with open(pdf_file_path, "rb") as pdf_file:
        file_content = pdf_file.read()
        encoded_content = base64.b64encode(file_content).decode('utf-8')

    # Step 3: Instantiate the parser
    parser = ResumeParser()

    # Step 4: Call the asynchronous function and get the result
    try:
        parsed_data = await parser.parse_resume(encoded_content, filename)
        
        # Print the results in a readable JSON format
        print("Successfully parsed resume. The returned data is:")
        print(json.dumps(parsed_data, indent=2))

    except Exception as e:
        print(f"An error occurred during parsing: {e}")

# Run the main asynchronous function
if __name__ == "__main__":
    asyncio.run(main())