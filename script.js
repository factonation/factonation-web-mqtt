// =====================
// Topics
// =====================
const topicPrefix = "kmitl/factonation";

const topicWill = `${topicPrefix}/will`;
const topicHmiStatus = `${topicPrefix}/hmi/status`;
const topicHmiDataRead = `${topicPrefix}/hmi/data-read`;
const topicHmiDataWrite = `${topicPrefix}/hmi/data-write`;

// =====================
// MQTT Connections
// =====================
const client = mqtt.connect("wss://broker.emqx.io:8084/mqtt", {
  clientId: "web_dashboard_" + Math.random().toString(16).slice(2, 10), // avoid clientId conflicts
  clean: true, // start a brand new session not persisted session, web browser can't guarantee clientId uniqueness and stability
  connectTimeout: 4000, // ms
  reconnectPeriod: 2000, // ms
  will: {
    topic: topicWill,
    payload: "offline",
    qos: 1,
    retain: true // new subscribers will immediately receive the retained value
  }
});

// =====================
// UI Utilities
// =====================
const setText = (id, text, onlineStatus) => {
  const element = document.getElementById(id);
  element.textContent = text;

  if (onlineStatus === true) {
    element.classList.remove("offline");
    element.classList.add("online");
  } else if (onlineStatus === false) {
    element.classList.remove("online");
    element.classList.add("offline");
  }

};

// =====================
// Event Handlers
// =====================

// When connected
client.on("connect", () => {
  client.subscribe(topicWill, { qos: 1 });
  client.subscribe(topicHmiStatus, { qos: 1 });
  client.subscribe(topicHmiDataRead, { qos: 1 });
});

// When disconnected
client.on("close", () => {
});

// =====================
// Connection Handling
// =====================

let lastHeartbeat = Date.now();

// Incoming messages
client.on("message", (topic, message) => {
  // hmi offline unexpectedly, but hmi doesn't support will message
  if (topic === topicWill) {
    // can handle will here if supported
  }

  if (topic === topicHmiStatus) {
    lastHeartbeat = Date.now(); // update last seen
    setText("hmi-status", "ONLINE", true);
  }

  if (topic === topicHmiDataRead) {
    const data = JSON.parse(message.toString());
    updatePLCData(data);
  }
});

// Periodically check heartbeat
setInterval(() => {
  if (Date.now() - lastHeartbeat > 5000) { // 5 sec timeout
    setText("hmi-status", "OFFLINE", false);
    setText("plc1-status", "Unknown", false);
    setText("plc2-status", "Unknown", false);
    setText("plc3-status", "Unknown", false);
  } else {
    setText("hmi-status", "ONLINE", true);
  }
}, 1000);

// =====================
// Update UI
// =====================
function updatePLCData(data) {
  setText("timestamp", new Date().toLocaleTimeString());

  // Determine online/offline by checking if data exists
  setText("plc1-status", data.plc1_hb ? "ONLINE" : "OFFLINE", data.plc1_hb);
  setText("plc2-status", data.plc2_hb ? "ONLINE" : "OFFLINE", data.plc2_hb);
  setText("plc3-status", data.plc3_hb ? "ONLINE" : "OFFLINE", data.plc3_hb);

  // Update values
  document.getElementById("plc1-m0").textContent = data.plc1_m0 ? "ON" : "OFF";
  document.getElementById("plc1-d0-val").textContent = data.plc1_d0;

  document.getElementById("plc2-m0").textContent = data.plc2_m0 ? "ON" : "OFF";
  document.getElementById("plc2-d0-val").textContent = data.plc2_d0;

  document.getElementById("plc3-m0").textContent = data.plc3_m0 ? "ON" : "OFF";
  document.getElementById("plc3-d0-val").textContent = data.plc3_d0;
}

// =====================
// Write Data
// =====================

function createJsonPayload(key, value) {
  const payloadObject = {};
  payloadObject[key] = value;
  return JSON.stringify(payloadObject);
}

function writeM(deviceRegister, value) {
  const writePayload = createJsonPayload(deviceRegister, value);
  // console.log(writePayload);
  client.publish(
    topicHmiDataWrite,
    writePayload,
    { qos: 1 }
  );
}

function writeD(deviceRegister) {
  const val = parseInt(document.getElementById(deviceRegister).value);
  const writePayload = createJsonPayload(deviceRegister, val);
  // console.log(writePayload)
  client.publish(
    topicHmiDataWrite,
    writePayload,
    { qos: 1 }
  );
}