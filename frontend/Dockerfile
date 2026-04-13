# 1. Use a lightweight Node.js environment
FROM node:18-slim

# 2. Set the working directory inside the container
WORKDIR /app

# 3. Copy package.json first (this makes future builds much faster)
COPY package*.json ./

# 4. Install React dependencies
RUN npm install

# 5. Copy the rest of your frontend code
COPY . .

# 6. Expose the port React uses
EXPOSE 3000

# 7. Start the development server
CMD ["npm", "start"]