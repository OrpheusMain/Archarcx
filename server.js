const express = require('express');
const { Mistral } = require('@mistralai/mistralai');
const axios = require('axios');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

async function searchWeb(query) {
    try {
        const response = await axios.post('https://api.tavily.com/search', {
            api_key: process.env.TAVILY_API_KEY,
            query: query,
            search_depth: "basic",
            max_results: 3
        });
        return response.data.results.map(r => `Kaynak: ${r.title}\nBilgi: ${r.content}`).join('\n\n');
    } catch (error) {
        console.error("Tavily Hatası:", error.message);
        return "Güncel internet verisine ulaşılamadı.";
    }
}

app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;
    const lastUserMsg = messages[messages.length - 1].content;

    try {
        const intentCheck = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system", 
                    content: "Senin adın ArchArcx, Kullanıcı mesajı güncel bilgi, hava durumu, haber, fiyat veya araştırma gerektiriyor mu? Sadece 'EVET' veya 'HAYIR' yaz."
                },
                { role: "user", content: lastUserMsg }
            ],
            maxTokens: 5,
            temperature: 0
        });

        const needsSearch = intentCheck.choices[0].message.content.toUpperCase().includes("EVET");
        let webContext = "";

        if (needsSearch) {
            webContext = await searchWeb(lastUserMsg);
        }

        const response = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system",
                    content: `Sen ArchArcx v3.0 asistanısın. ${needsSearch ? "İnternet verilerini kullan: " + webContext : "Kendi genel bilgilerinle cevap ver."}`
                },
                ...messages
            ],
            temperature: 0.4
        });

        res.json({ 
            response: response.choices[0].message.content,
            searched: needsSearch 
        });

    } catch (error) {
        console.error("Hata:", error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(3000, () => console.log("ArchArcx v3.0 Port 3000'de hazır."));
