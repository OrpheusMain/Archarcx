const express = require('express');
const { Mistral } = require('@mistralai/mistralai');
require('dotenv').config();

const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.static(__dirname));

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

function generateImageUrl(prompt) {
    const cleanPrompt = prompt.replace(/resim çiz|görsel oluştur|çiz|yap/gi, '').trim();
    const encodedPrompt = encodeURIComponent(cleanPrompt || prompt);
    const seed = Math.floor(Math.random() * 1000000);
    return `https://image.pollinations.ai/prompt/${encodedPrompt}?seed=${seed}&width=1024&height=1024&nologo=true`;
}

app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;
    
    if (!messages || messages.length === 0) {
        return res.status(400).json({ error: "Mesaj geçmişi boş olamaz." });
    }

    const lastUserMsg = messages[messages.length - 1].content;

    try {
        const intentCheck = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system", 
                    content: "Görevin kullanıcı mesajını analiz etmektir. Eğer kullanıcı bir resim, görsel, fotoğraf çizilmesini veya oluşturulmasını istiyorsa sadece 'RESIM' yaz. Diğer tüm sohbet, soru veya teknik destek durumları için sadece 'SOHBET' yaz. Başka hiçbir açıklama yapma."
                },
                { role: "user", content: lastUserMsg }
            ],
            maxTokens: 5,
            temperature: 0
        });

        const intent = intentCheck.choices[0].message.content.trim().toUpperCase();


        if (intent.includes("RESIM")) {
            const imageUrl = generateImageUrl(lastUserMsg);
            return res.json({ 
                response: "İsteğin üzerine bu görseli ArchArcx motoruyla senin için tasarladım:",
                image: imageUrl,
                type: "image",
                searched: false
            });
        }

        const response = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system",
                    content: "Sen ArchArcx v3.5 asistanısın. Yüksek teknolojili, yardımsever ve teknik konularda uzman bir yapay zekasın. Yanıtlarını markdown formatında ver."
                },
                ...messages
            ],
            temperature: 0.7
        });

        res.json({ 
            response: response.choices[0].message.content,
            type: "text",
            image: null,
            searched: false
        });

    } catch (error) {
        console.error("ArchArcx Sunucu Hatası:", error);
        res.status(500).json({ 
            error: "Sistem bir hata ile karşılaştı.", 
            details: error.message 
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`
    -------------------------------------------
    ArchArcx v3.5 Sistemleri Devreye Alındı
    Port: ${PORT}
    URL: http://localhost:${PORT}
    -------------------------------------------
    `);
});
