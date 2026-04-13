import React, { useState } from 'react';
// 1. ADDED 'HardDrive' icon for the memory database
import { Brain, Database, Target, Wand2, Zap, HardDrive } from 'lucide-react';

function App() {
  const [state, setState] = useState({ x: 0, y: 0 });
  const [mode, setMode] = useState('basic');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [accumulatedReward, setAccumulatedReward] = useState(0);
  const [logs, setLogs] = useState([]);

  const getDecision = async () => {
    if (state.x === 4 && state.y === 4) return; 
    setLoading(true);
    try {
      const response = await fetch('http://localhost:5000/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: [state.x, state.y], mode }),
      });
      const data = await response.json();
      
      setResult(data);
      setState({ x: data.state[0], y: data.state[1] });
      setAccumulatedReward(prev => prev + data.reward);
      
      setLogs(prev => [
        `[Agent @ (${state.x}, ${state.y})] Chose: ${data.action} | Context: "${data.retrieved_context}" | Reward: ${data.reward}. Total: ${accumulatedReward + data.reward}`,
        ...prev
      ]);

    } catch (error) {
      console.error("Connectivity Error:", error);
    }
    setLoading(false);
  };

  const resetGame = () => {
    setState({ x: 0, y: 0 });
    setResult(null);
    setAccumulatedReward(0);
    setLogs([]);
  };

  const GridCell = ({ x, y, children }) => {
    const isGoal = x === 4 && y === 4;
    return (
      <div className={`relative aspect-square border border-slate-700/50 flex items-center justify-center
        ${isGoal ? 'bg-green-950/50 border-green-500/50' : 'bg-slate-900'} 
        transition-colors duration-200`}>
        {children}
        <span className="absolute bottom-1 right-1 text-[9px] text-slate-600 font-mono">({x},{y})</span>
      </div>
    );
  };

  const getAgentIcon = (action) => {
    return '🤖';
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-slate-100 p-6 md:p-10 font-sans selection:bg-purple-900">
      
      <div className="flex items-center justify-between gap-6 mb-10 pb-6 border-b border-slate-800">
        <div className="flex items-center gap-4">
          <Brain className="text-purple-400 size-10" />
          <div>
            <h1 className="text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">RL Agent Brain Hub</h1>
            <p className="text-slate-500 font-medium">Testing Reinforcement Learning + Dual RAG + Qdrant Memory</p>
          </div>
        </div>
        
        <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 shadow-2xl flex items-center gap-4">
          <Target className="size-8 text-green-400"/>
          <div>
            <div className="text-xs uppercase text-slate-500 font-bold tracking-wider">Accumulated Reward</div>
            <div className="text-3xl font-black text-green-400 font-mono">{accumulatedReward.toFixed(1)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
        
        <div className="space-y-6">
          <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
            <div className="flex items-center gap-3 mb-5">
              <Zap className="text-blue-400 size-6" />
              <h2 className="text-xl font-bold">Agent Brain Configuration</h2>
            </div>
            
            <label className="block text-sm font-semibold text-slate-400 mb-2">Knowledge Source (Mode)</label>
            
            {/* 2. CHANGED to a 3-column grid to fit the new button */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
              
              <button onClick={() => setMode('basic')} 
                className={`p-3 rounded-xl border-2 flex flex-col items-center gap-2 text-center transition-all ${mode === 'basic' ? 'border-blue-500 bg-blue-950/30' : 'border-slate-800 hover:border-slate-600'}`}>
                <Database className="text-blue-400 size-6" />
                <span className="font-bold text-sm">Static RAG</span>
                <span className="text-[10px] text-slate-500">FAISS Rules</span>
              </button>
              
              <button onClick={() => setMode('llm')} 
                className={`p-3 rounded-xl border-2 flex flex-col items-center gap-2 text-center transition-all ${mode === 'llm' ? 'border-purple-500 bg-purple-950/30' : 'border-slate-800 hover:border-slate-600'}`}>
                <Wand2 className="text-purple-400 size-6" />
                <span className="font-bold text-sm">Dynamic RAG</span>
                <span className="text-[10px] text-slate-500">Gemini AI</span>
              </button>

              {/* 3. ADDED the Memory Button */}
              <button onClick={() => setMode('memory')} 
                className={`p-3 rounded-xl border-2 flex flex-col items-center gap-2 text-center transition-all ${mode === 'memory' ? 'border-green-500 bg-green-950/30' : 'border-slate-800 hover:border-slate-600'}`}>
                <HardDrive className="text-green-400 size-6" />
                <span className="font-bold text-sm">Long-Term Memory</span>
                <span className="text-[10px] text-slate-500">Qdrant DB</span>
              </button>

            </div>

            <button onClick={getDecision} disabled={loading || (state.x === 4 && state.y === 4)}
              className={`w-full py-5 rounded-2xl font-black text-lg shadow-lg flex items-center justify-center gap-3 active:scale-95 transition-all
              ${state.x === 4 && state.y === 4 ? 'bg-green-600 text-white cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-500 text-white'}`}>
              {state.x === 4 && state.y === 4 ? "Goal Reached! 🎉" : loading ? "Thinking..." : <><Zap size={22} /> Tell Agent To Move</>}
            </button>
            { (state.x !== 0 || state.y !== 0) && ( <button onClick={resetGame} className="w-full text-center mt-3 text-sm text-slate-600 hover:text-red-400 underline">Reset Agent</button> ) }
          </div>

          {result && (
            <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl space-y-4">
              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700/50">
                <div className="text-xs uppercase text-slate-600 font-bold mb-1">Agent Action</div>
                <p className="text-4xl font-black text-white font-mono">{result.action}</p>
              </div>
              
              {/* 4. UPDATED HUD to handle Memory colors and text */}
              <div className={`p-4 rounded-lg border-l-4 
                ${result.mode === 'llm' ? 'border-purple-500 bg-purple-950/30' : 
                  result.mode === 'memory' ? 'border-green-500 bg-green-950/30' : 
                  'border-blue-500 bg-blue-950/30'}`}>
                
                <div className="text-xs uppercase text-slate-600 font-bold mb-1 flex items-center gap-1">
                  {result.mode === 'memory' ? <HardDrive size={12}/> : <Database size={12}/>} 
                  {result.mode === 'llm' ? 'LLM Advice' : result.mode === 'memory' ? 'Qdrant Recall' : 'FAISS Context'}
                </div>
                <p className="text-sm italic text-slate-300">"{result.retrieved_context}"</p>
              
              </div>
            </div>
          )}
        </div>

        <div className="bg-[#161b22] p-2 rounded-2xl border border-slate-800 shadow-xl flex items-center justify-center lg:col-span-2">
          <div className="grid grid-cols-5 aspect-square w-full max-w-xl border-2 border-slate-700 rounded-lg overflow-hidden bg-slate-950">
            {[...Array(5)].map((_, x) =>
              [...Array(5)].map((_, y) => (
                <GridCell key={`${x}-${y}`} x={x} y={y}>
                  {state.x === x && state.y === y && (
                    <div className="relative z-10 text-5xl flex items-center justify-center transition-all duration-300 ease-in-out">
                      {getAgentIcon(result?.action)}
                      <div className="absolute inset-0 bg-blue-600/30 blur-xl rounded-full"></div>
                    </div>
                  )}
                  {x === 4 && y === 4 && (state.x !== 4 || state.y !== 4) && (
                    <span className="text-5xl opacity-40">🍕</span>
                  )}
                </GridCell>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 shadow-2xl">
        <h3 className="text-xl font-bold mb-4">RL System Logs (Q-Table & Reward Data)</h3>
        <div className="h-48 overflow-y-auto bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-slate-400 space-y-2 selection:bg-yellow-900 selection:text-white">
          {logs.length === 0 ? (
            <div className="text-slate-700 italic flex items-center h-full justify-center">Agent logs will appear here when it moves...</div>
          ) : (
            logs.map((log, index) => (
              <p key={index} className="border-b border-slate-800/50 pb-2">{log}</p>
            ))
          )}
        </div>
      </div>
      
      <p className="text-center mt-8 text-xs text-slate-800">Designed for student deployment portfolio</p>
    </div>
  );
}

export default App;