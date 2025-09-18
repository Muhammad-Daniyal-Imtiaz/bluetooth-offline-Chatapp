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
  const [availableDevices, setAvailableDevices] = useState([]);
  const [error, setError] = useState('');
  const [server, setServer] = useState(null);
  const [characteristic, setCharacteristic] = useState(null);

  // Check if Bluetooth is available in the browser
  useEffect(() => {
    if (!navigator.bluetooth) {
      setError('Web Bluetooth API is not supported in this browser. Please use Chrome, Edge, or another supported browser.');
    }
  }, []);

  // Request Bluetooth device and connect
  const connectToDevice = async (device = null) => {
    try {
      setError('');
      setIsScanning(true);
      
      let selectedDevice = device;
      if (!selectedDevice) {
        selectedDevice = await navigator.bluetooth.requestDevice({
          filters: [
            { services: ['battery_service'] },
            { namePrefix: 'MessageDevice' }
          ],
          optionalServices: ['generic_access', 'battery_service']
        });
      }
      
      setDeviceName(selectedDevice.name || 'Unknown Device');
      
      const server = await selectedDevice.gatt.connect();
      setServer(server);
      
      // Get the generic access service to read device name
      const service = await server.getPrimaryService('generic_access');
      const characteristic = await service.getCharacteristic('gap.device_name');
      
      // Read the actual device name
      const value = await characteristic.readValue();
      const decoder = new TextDecoder();
      const name = decoder.decode(value);
      if (name) setDeviceName(name);
      
      setCharacteristic(characteristic);
      setIsConnected(true);
      setIsScanning(false);
      
      // Start notifications for incoming messages
      await characteristic.startNotifications();
      characteristic.addEventListener('characteristicvaluechanged', handleNotifications);
      
      addMessage('System', `Connected to ${name || selectedDevice.name} successfully!`);
      
    } catch (err) {
      setError(`Connection failed: ${err.message}`);
      setIsScanning(false);
    }
  };

  // Scan for available devices
  const scanForDevices = async () => {
    try {
      setError('');
      setIsScanning(true);
      
      // Request a device with specific services
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['generic_access', 'battery_service']
      });
      
      // If a device is selected, connect to it
      if (device) {
        await connectToDevice(device);
      } else {
        setIsScanning(false);
      }
    } catch (err) {
      setError(`Scanning failed: ${err.message}`);
      setIsScanning(false);
    }
  };

  // Handle incoming messages
  const handleNotifications = (event) => {
    const value = event.target.value;
    const decoder = new TextDecoder();
    const message = decoder.decode(value);
    addMessage(deviceName, message);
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
    setMessages(prev => [...prev, { 
      sender, 
      text, 
      timestamp: new Date(),
      id: Date.now() + Math.random()
    }]);
  };

  // Disconnect from device
  const disconnectDevice = async () => {
    if (server && server.connected) {
      server.disconnect();
    }
    setIsConnected(false);
    setDeviceName('');
    setServer(null);
    setCharacteristic(null);
    addMessage('System', 'Disconnected from device');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      <Head>
        <title>Bluetooth Messenger</title>
        <meta name="description" content="Send messages via Bluetooth" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <main className="container mx-auto px-4 py-8 max-w-md">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden p-6">
          <h1 className="text-3xl font-bold text-center mb-6 text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600">
            Bluetooth Messenger
          </h1>

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-4 flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          )}

          {/* Connection Status */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-gray-600 font-medium">Status:</span>
              <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                isConnected ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            
            {deviceName && (
              <div className="flex items-center justify-between">
                <span className="text-gray-600 font-medium">Device:</span>
                <span className="font-medium text-blue-600">{deviceName}</span>
              </div>
            )}
          </div>

          {/* Connection Controls */}
          <div className="flex flex-col gap-3 mb-6">
            {!isConnected ? (
              <button
                onClick={scanForDevices}
                disabled={isScanning}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center transition-colors disabled:opacity-50"
              >
                {isScanning ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Scanning for devices...
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                    Connect to a Device
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={disconnectDevice}
                className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
                </svg>
                Disconnect
              </button>
            )}
          </div>

          {/* Message Display */}
          <div className="mb-6 h-64 overflow-y-auto border rounded-lg p-4 bg-gray-50 flex flex-col">
            {messages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
                <p>No messages yet. Connect to a device to start chatting.</p>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`mb-3 ${msg.sender === 'You' ? 'text-right' : ''}`}>
                  <div className={`inline-block rounded-xl px-4 py-2 max-w-xs ${
                    msg.sender === 'You' 
                      ? 'bg-blue-500 text-white rounded-br-none' 
                      : 'bg-gray-200 text-gray-800 rounded-bl-none'
                  }`}>
                    <p className="text-sm">{msg.text}</p>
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
                className="flex-1 border rounded-l-lg py-3 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={sendMessage}
                disabled={!inputMessage.trim()}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-r-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          )}
        </div>

        <div className="mt-8 text-center text-gray-500 text-sm">
          <p className="flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
            Note: Both devices need to have Bluetooth enabled and be paired before messaging.
          </p>
          <p className="mt-2">
            Look for devices with names starting with "MessageDevice" for easier identification.
          </p>
        </div>
      </main>
    </div>
  );
}