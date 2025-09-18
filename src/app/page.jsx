'use client'
// pages/index.js
import { useState, useEffect } from 'react';
import Head from 'next/head';

export default function BluetoothMessenger() {
  const [isConnected, setIsConnected] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [error, setError] = useState('');
  const [server, setServer] = useState(null);
  const [characteristic, setCharacteristic] = useState(null);

  // Check if Bluetooth is available in the browser
  useEffect(() => {
    if (!navigator.bluetooth) {
      setError('Web Bluetooth API is not supported in this browser. Please use Chrome or Edge.');
    }
  }, []);

  // Request Bluetooth device and connect
  const connectToDevice = async () => {
    try {
      setError('');
      setIsScanning(true);
      
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['generic_access', 'battery_service']
      });
      
      setDeviceName(device.name || 'Unknown Device');
      
      const server = await device.gatt.connect();
      setServer(server);
      
      // Get the generic access service
      const service = await server.getPrimaryService('generic_access');
      
      // Get device name characteristic
      const characteristic = await service.getCharacteristic('gap.device_name');
      
      setCharacteristic(characteristic);
      setIsConnected(true);
      setIsScanning(false);
      
      // Start notifications for incoming messages
      await characteristic.startNotifications();
      characteristic.addEventListener('characteristicvaluechanged', handleNotifications);
      
      addMessage('System', 'Connected to device successfully!');
      
    } catch (err) {
      setError(`Connection failed: ${err.message}`);
      setIsScanning(false);
    }
  };

  // Handle incoming messages
  const handleNotifications = (event) => {
    const value = event.target.value;
    const decoder = new TextDecoder();
    const message = decoder.decode(value);
    addMessage('Partner', message);
  };

  // Send message via Bluetooth
  const sendMessage = async () => {
    if (!inputMessage.trim() || !characteristic) return;
    
    try {
      const encoder = new TextEncoder();
      await characteristic.writeValue(encoder.encode(inputMessage));
      addMessage('You', inputMessage);
      setInputMessage('');
    } catch (err) {
      setError(`Failed to send message: ${err.message}`);
    }
  };

  // Add message to chat history
  const addMessage = (sender, text) => {
    setMessages(prev => [...prev, { sender, text, timestamp: new Date() }]);
  };

  // Disconnect from device
  const disconnectDevice = async () => {
    if (server && server.connected) {
      await server.disconnect();
    }
    setIsConnected(false);
    setDeviceName('');
    setServer(null);
    setCharacteristic(null);
    addMessage('System', 'Disconnected from device');
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <Head>
        <title>Bluetooth Messenger</title>
        <meta name="description" content="Send messages via Bluetooth" />
      </Head>

      <main className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-center mb-8 text-blue-600">
          Bluetooth Messenger
        </h1>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <div className="max-w-md mx-auto bg-white rounded-xl shadow-md overflow-hidden p-6">
          {/* Connection Status */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-gray-600">Status:</span>
              <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                isConnected ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            
            {deviceName && (
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Device:</span>
                <span className="font-medium">{deviceName}</span>
              </div>
            )}
          </div>

          {/* Connection Controls */}
          <div className="flex justify-center mb-6">
            {!isConnected ? (
              <button
                onClick={connectToDevice}
                disabled={isScanning}
                className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded flex items-center"
              >
                {isScanning ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Scanning...
                  </>
                ) : 'Connect to Device'}
              </button>
            ) : (
              <button
                onClick={disconnectDevice}
                className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded"
              >
                Disconnect
              </button>
            )}
          </div>

          {/* Message Display */}
          <div className="mb-6 h-64 overflow-y-auto border rounded-lg p-4 bg-gray-50">
            {messages.length === 0 ? (
              <p className="text-gray-500 text-center">No messages yet. Connect to a device to start chatting.</p>
            ) : (
              messages.map((msg, index) => (
                <div key={index} className={`mb-3 ${msg.sender === 'You' ? 'text-right' : ''}`}>
                  <div className={`inline-block rounded-lg px-4 py-2 max-w-xs ${
                    msg.sender === 'You' 
                      ? 'bg-blue-500 text-white' 
                      : 'bg-gray-200 text-gray-800'
                  }`}>
                    <p>{msg.text}</p>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {msg.sender} • {msg.timestamp.toLocaleTimeString()}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Message Input */}
          {isConnected && (
            <div className="flex">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="Type your message..."
                className="flex-1 border rounded-l-lg py-2 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={sendMessage}
                disabled={!inputMessage.trim()}
                className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-r-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Send
              </button>
            </div>
          )}
        </div>

        <div className="mt-8 text-center text-gray-500 text-sm">
          <p>Note: Both devices need to have Bluetooth enabled and be paired before messaging.</p>
        </div>
      </main>
    </div>
  );
}