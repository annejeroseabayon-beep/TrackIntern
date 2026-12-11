import { useEffect, useState } from "react";


export default function Messages({ otherUser, onBack }) {
 const [messages, setMessages] = useState([]);
 const [message, setMessage] = useState("");


 const user = JSON.parse(localStorage.getItem("user"));
 const userId = user.userId;


 useEffect(() => {
 async function loadMessages() {
 const response = await fetch(
 `http://localhost:3001/api/messages/${userId}/${otherUser.userId}`
 );


 const data = await response.json();


 setMessages(data.messages || []);
 }


 loadMessages();


 const timer = setInterval(loadMessages, 3000);


 return () => clearInterval(timer);
 }, [userId, otherUser.userId]);


 async function sendMessage(event) {
 event.preventDefault();


 if (message.trim() === "") return;


 await fetch("http://localhost:3001/api/messages", {
 method: "POST",
 headers: {
 "Content-Type": "application/json"
 },
 body: JSON.stringify({
 senderId: userId,
 receiverId: otherUser.userId,
 message: message
 })
 });


 setMessage("");
 }


 return (
 <div>
 <button onClick={onBack}>Back to Inbox</button>


 <h2>Chat with {otherUser.username}</h2>


 <div style={{ height: "300px", overflowY: "auto" }}>
 {messages.map(item => (
 <p
 key={item.id}
 style={{
 textAlign:
 item.senderId === userId
 ? "right"
 : "left"
 }}
 >
 {item.message}
 </p>
 ))}
 </div>


 <form onSubmit={sendMessage}>
 <input
 value={message}
 onChange={event => setMessage(event.target.value)}
 placeholder="Type a message..."
 />


 <button type="submit">Send</button>
 </form>
 </div>
 );
}
