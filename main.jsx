import React, { useState, useRef, useEffect } from 'react';

// Sohbet balonları, input ve animasyonları içeren ana bileşen
function ChatbotInterface() {
    // Mesaj geçmişi
    const [messages, setMessages] = useState([
        { id: 1, text: "Merhaba! Ben Mistral AI destekli asistanınızım. Size nasıl yardımcı olabilirim?", sender: 'bot' },
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);

    // Otomatik olarak en son mesaja kaydırma işlevi
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(scrollToBottom, [messages]);

    // Mesaj gönderme işlevi
    const handleSend = async (e) => {
        e.preventDefault();
        // Yükleniyorsa veya boşsa gönderme
        if (input.trim() === '' || isLoading) return; 

        const newUserMessage = { id: Date.now(), text: input, sender: 'user' };

        // Kullanıcının mesajını geçici olarak ekle
        const updatedMessages = [...messages, newUserMessage];
        setMessages(updatedMessages);
        setInput('');
        setIsLoading(true); // Yüklenme durumunu başlat

        // Mistral API için mesaj geçmişini hazırla
        // Mistral API formatı: {role: 'user'/'assistant', content: '...'}
        const messagesForAPI = updatedMessages.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'assistant',
            content: msg.text
        }));

        try {
            // *** GERÇEK MISTRAL API ÇAĞRISI (Proxy Üzerinden) ***
            // Arka uçtaki (server.js) /api/chat endpoint'ine istek gönderiyoruz
            const response = await fetch('/api/chat', { 
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ messages: messagesForAPI })
            });

            const data = await response.json();

            if (!response.ok) {
                // Sunucudan gelen hata mesajını veya HTTP durum kodunu yakala
                throw new Error(data.error || `Sunucu Hatası: ${response.status}`);
            }

            const botResponseText = data.response; // server.js'ten gelen yanıt

            const botResponse = {
                id: Date.now() + 1,
                text: botResponseText,
                sender: 'bot'
            };

            // Bot yanıtını mesajlara ekle
            setMessages(prev => [...prev, botResponse]);

        } catch (error) {
            console.error("API çağrısı sırasında hata oluştu:", error);
            
            // Hata durumunda kullanıcıya hata mesajı göster
            const errorMessage = {
                id: Date.now() + 1,
                text: `Hata: Yapay zeka yanıtı alınamadı. Lütfen sunucu durumunu kontrol edin. Hata Mesajı: ${error.message}`,
                sender: 'bot'
            };
            setMessages(prev => [...prev, errorMessage]);

        } finally {
            setIsLoading(false); // Yüklenme durumunu sonlandır
        }
    };

    // Bekleme (Loading) Animasyonu Bileşeni - Modern ve Minimalist
    const LoadingAnimation = () => (
        <div className="flex items-center space-x-2 p-3 bg-gray-100 rounded-lg max-w-xs self-start">
            <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-0"></div>
            <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-150"></div>
            <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-300"></div>
            <span className="text-sm text-gray-600 ml-3">Yapay zeka yanıt oluşturuyor...</span>
        </div>
    );

    // Sohbet Balonu Bileşeni
    const MessageBubble = ({ text, sender }) => {
        const isUser = sender === 'user';
        const baseClasses = "max-w-xs lg:max-w-md px-4 py-2 my-1 rounded-xl shadow-md transition-all duration-300 ease-in-out";
        
        return (
            <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div className={`${baseClasses} ${isUser 
                    ? 'bg-indigo-600 text-white rounded-br-none' 
                    : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'
                }`}>
                    {text}
                </div>
            </div>
        );
    };

    // Açılış Animasyonu (Tek Seferlik Fade-in)
    const [isLoaded, setIsLoaded] = useState(false);
    useEffect(() => {
        setIsLoaded(true);
    }, []);

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <div 
                className={`w-full max-w-4xl h-[80vh] bg-white rounded-3xl shadow-2xl flex flex-col transition-opacity duration-1000 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
                style={{ maxHeight: '800px' }}
            >
                {/* Başlık */}
                <div className="p-5 border-b border-gray-200 bg-indigo-700 rounded-t-3xl flex items-center justify-between">
                    <h1 className="text-2xl font-bold text-white">
                        🚀 Mistral AI Sohbet Botu (Canlı API)
                    </h1>
                    <span className="text-sm text-indigo-200 font-medium">Online</span>
                </div>

                {/* Sohbet Alanı */}
                <div className="flex-grow p-6 overflow-y-auto space-y-4 custom-scrollbar">
                    {messages.map(msg => (
                        <MessageBubble key={msg.id} text={msg.text} sender={msg.sender} />
                    ))}
                    {isLoading && <LoadingAnimation />} {/* Yükleniyor animasyonu */}
                    <div ref={messagesEndRef} /> {/* Kaydırma için boş div */}
                </div>

                {/* Giriş Formu */}
                <form onSubmit={handleSend} className="p-4 border-t border-gray-200">
                    <div className="flex space-x-3">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={isLoading}
                            placeholder={isLoading ? "Yanıt bekleniyor..." : "Mesajınızı buraya yazın..."}
                            className="flex-grow p-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all disabled:bg-gray-100"
                        />
                        <button
                            type="submit"
                            disabled={isLoading || input.trim() === ''}
                            className="p-3 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 transition-colors disabled:bg-indigo-300 disabled:cursor-not-allowed"
                        >
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" transform="rotate(90 12 12)" />
                            </svg>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// Özel CSS: Tailwind'in yapamadığı kısımlar için
const customStyles = `
/* Kaydırma çubuğunu güzelleştirme (Webkit tarayıcılar için) */
.custom-scrollbar::-webkit-scrollbar {
  width: 8px;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1; /* slate-300 */
  border-radius: 20px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background-color: #f8fafc; /* slate-50 */
}

/* Yüklenme animasyonu gecikmeleri */
.delay-0 { animation-delay: 0s; }
.delay-150 { animation-delay: 0.15s; }
.delay-300 { animation-delay: 0.3s; }

@keyframes bounce {
  0%, 100% {
    transform: translateY(-50%);
    animation-timing-function: cubic-bezier(0.8, 0, 1, 1);
  }
  50% {
    transform: translateY(0);
    animation-timing-function: cubic-bezier(0, 0, 0.2, 1);
  }
}

.animate-bounce {
  animation: bounce 1s infinite;
}
`;


// Uygulamanın tamamı
export default function App() {
    return (
        <>
            <style>{customStyles}</style>
            <ChatbotInterface />
        </>
    );
}