export default function SettingsPage() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-2">Settings</h1>
      <p className="text-neutral-500 mb-8">
        API keys, store connections, and agent configuration.
      </p>

      <div className="space-y-4 max-w-xl">
        {[
          {
            name: "Shopify",
            status: "Connected",
            phase: 2,
          },
          {
            name: "Meta Ad Library",
            status: "Pending verification",
            phase: 1,
          },
          {
            name: "Meta Marketing API",
            status: "Not connected",
            phase: 4,
          },
          {
            name: "OpenAI (DALL-E 3)",
            status: process.env.OPENAI_API_KEY ? "Connected" : "Not configured",
            phase: "Image Studio",
          },
          {
            name: "Google Gemini (Imagen)",
            status: process.env.GEMINI_API_KEY ? "Connected" : "Not configured",
            phase: "Image Studio",
          },
          {
            name: "Canva",
            status: "Available",
            phase: 3,
          },
          {
            name: "ElevenLabs",
            status: process.env.ELEVENLABS_API_KEY ? "Connected" : "Not configured",
            phase: 3,
          },
          {
            name: "Claude API",
            status: "Not configured",
            phase: 1,
          },
        ].map((api) => (
          <div
            key={api.name}
            className="bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-3 flex items-center justify-between"
          >
            <div>
              <p className="text-sm font-medium">{api.name}</p>
              <p className="text-xs text-neutral-600">{typeof api.phase === "number" ? `Phase ${api.phase}` : api.phase}</p>
            </div>
            <span
              className={`text-xs px-2 py-1 rounded ${
                api.status === "Available" || api.status === "Connected"
                  ? "bg-green-900/30 text-green-400"
                  : api.status === "Pending verification"
                  ? "bg-yellow-900/30 text-yellow-400"
                  : "bg-neutral-800 text-neutral-500"
              }`}
            >
              {api.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
