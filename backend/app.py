import numpy as np
import faiss
from flask import Flask, request, jsonify
from flask_cors import CORS
from sentence_transformers import SentenceTransformer
import google.generativeai as genai
import os
import uuid
from qdrant_client import QdrantClient
from qdrant_client.http.models import Distance, VectorParams, PointStruct

app = Flask(__name__)
CORS(app)

# --- Configuration & RL Setup ---
GRID_SIZE = 5
GOAL = (4, 4)
ACTIONS = ["UP", "DOWN", "LEFT", "RIGHT"]
q_table = np.zeros((GRID_SIZE, GRID_SIZE, len(ACTIONS)))
learning_rate = 0.1
discount_factor = 0.9

# --- 1. Static RAG Setup (FAISS) ---
model = SentenceTransformer('all-MiniLM-L6-v2')
knowledge_base = [
    "If you are at the top edge, do not move UP to avoid boundary hits.",
    "If you are at the left edge, avoid moving LEFT.",
    "The goal is at (4,4). Moving RIGHT and DOWN generally gets you closer.",
    "Current state is near the goal; prioritize precision over exploration.",
]
kb_embeddings = model.encode(knowledge_base)
index = faiss.IndexFlatL2(kb_embeddings.shape[1])
index.add(np.array(kb_embeddings).astype('float32'))

# --- 2. Dynamic RAG Setup (LLM) ---
# It's best to use an environment variable so your key doesn't get pushed to GitHub!
genai.configure(api_key=os.getenv("GEMINI_API_KEY", "AIzaSyBC3n4l2Ds3XusUcUZW8xTFEFWOiXFYyBY"))

# --- 3. Long-Term Memory Setup (Qdrant) ---
qdrant_host = os.getenv("QDRANT_HOST", "localhost")
try:
    qdrant_client = QdrantClient(host=qdrant_host, port=6333)
    COLLECTION_NAME = "agent_memory"
    
    # Create the collection if it doesn't exist
    if not qdrant_client.collection_exists(COLLECTION_NAME):
        qdrant_client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=VectorParams(size=384, distance=Distance.COSINE),
        )
    qdrant_enabled = True
    print(f"✅ Qdrant Connected at {qdrant_host}:6333")
except Exception as e:
    print(f"⚠️ Warning: Could not connect to Qdrant at {qdrant_host}. Memory disabled.")
    qdrant_enabled = False


# --- Helper Functions ---
def get_llm_advice(state):
    try:
        model_llm = genai.GenerativeModel('gemini-pro')
        prompt = f"I am an RL agent in a 5x5 grid at {state}. The goal is (4,4). Give me 1 line of advice."
        response = model_llm.generate_content(prompt)
        return response.text
    except:
        return "Move towards the bottom right corner."

def get_static_advice(state):
    query = f"I am at position {state} in a grid."
    query_vec = model.encode([query])
    _, I = index.search(np.array(query_vec).astype('float32'), 1)
    return knowledge_base[I[0][0]]

def save_to_memory(state, action, reward):
    """Encodes the experience and saves it to Qdrant."""
    if not qdrant_enabled: return
    
    text = f"At position {state}, I moved {action} and got a reward of {reward}."
    vector = model.encode(text).tolist() # Reuse the MiniLM model for speed
    
    qdrant_client.upsert(
        collection_name=COLLECTION_NAME,
        points=[
            PointStruct(
                id=str(uuid.uuid4()),
                vector=vector,
                payload={
                    "x": state[0], 
                    "y": state[1], 
                    "action": action, 
                    "reward": float(reward), # Converted to pure float for JSON safely
                    "memory_text": text
                }
            )
        ]
    )

def query_memory(state):
    """Finds the most similar past experience using Qdrant."""
    if not qdrant_enabled: return "Memory database is offline."
    
    query_text = f"What happened at position {state}?"
    query_vector = model.encode(query_text).tolist()
    
    search_result = qdrant_client.search(
        collection_name=COLLECTION_NAME,
        query_vector=query_vector,
        limit=1
    )
    
    if search_result:
        return f"Memory Recall: {search_result[0].payload['memory_text']}"
    return "No past memory of this specific location."


# --- Main API Endpoint ---
@app.route('/predict', methods=['POST'])
def predict():
    data = request.json
    x, y = data['state']
    mode = data.get('mode', 'basic') # Default to basic if missing
    
    # 1. Get External Knowledge based on the UI dropdown
    if mode == "llm":
        advice = get_llm_advice((x, y))
    elif mode == "memory":
        advice = query_memory((x, y))
    else:
        advice = get_static_advice((x, y))
    
    # 2. Bias Q-Values based on advice
    temp_q = q_table[x, y].copy()
    if "RIGHT" in advice.upper(): temp_q[3] += 0.5
    if "DOWN" in advice.upper(): temp_q[1] += 0.5
    
    # 3. Choose Action (Epsilon-Greedy)
    action_idx = np.argmax(temp_q)
    action = ACTIONS[action_idx]
    
    # 4. Simulate Step & Reward
    new_x, new_y = x, y
    reward = -0.1 # Step penalty
    
    if action == "UP": new_x -= 1
    elif action == "DOWN": new_x += 1
    elif action == "LEFT": new_y -= 1
    elif action == "RIGHT": new_y += 1
    
    if new_x < 0 or new_x >= GRID_SIZE or new_y < 0 or new_y >= GRID_SIZE:
        reward = -2.0 # Boundary hit
        new_x, new_y = x, y
    elif (new_x, new_y) == GOAL:
        reward = 10.0 # Goal reached
        
    # 5. Update Q-Table
    best_next_q = np.max(q_table[new_x, new_y])
    q_table[x, y, action_idx] += learning_rate * (reward + discount_factor * best_next_q - q_table[x, y, action_idx])
    
    # 6. Save this new experience into Qdrant Long-Term Memory
    save_to_memory((x, y), action, reward)
    
    return jsonify({
        "state": [new_x, new_y],
        "action": action,
        "reward": float(reward),
        "retrieved_context": advice,
        "mode": mode
    })

if __name__ == '__main__':
    # host='0.0.0.0' is mandatory for Docker to expose the port to the host machine
    app.run(host='0.0.0.0', debug=True, port=5000)