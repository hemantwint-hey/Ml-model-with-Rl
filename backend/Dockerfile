# 1. Use a lightweight version of Python
FROM python:3.9-slim

# 2. Set the folder inside the container where our code will live
WORKDIR /app

# 3. Install necessary system tools (required for FAISS and sentence-transformers)
RUN apt-get update && apt-get install -y \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# 4. Copy the requirements file first and install packages
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 5. Copy all your Python code into the container
COPY . .

# 6. Open port 5000 so the React frontend can talk to it
EXPOSE 5000

# 7. Start the Flask server
CMD ["python", "app.py"]