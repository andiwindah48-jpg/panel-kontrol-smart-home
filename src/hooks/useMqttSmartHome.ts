import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mqtt, { MqttClient } from 'mqtt';
import type {
  ConnectionStatus,
  LampId,
  LampPowerState,
  MqttTopics,
  TemperaturePoint,
  TemperatureState,
} from '../types/mqtt';

export const BROKER_URL = 'wss://broker.hivemq.com:8884/mqtt';
export const DEFAULT_TOPIC_PREFIX = 'iot_rumah_2026/rumah';
const PREFIX_STORAGE_KEY = 'smarthome_mqtt_topic_prefix_v1';

const NUMERIC_PAYLOAD_REGEX = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

function loadSavedPrefix(): string {
  try {
    const saved = window.localStorage.getItem(PREFIX_STORAGE_KEY);
    if (saved && saved.trim().length > 0) {
      return sanitizePrefix(saved);
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return DEFAULT_TOPIC_PREFIX;
}

export function sanitizePrefix(raw: string): string {
  return raw.trim().replace(/^\/+|\/+$/g, '');
}

export function useMqttSmartHome() {
  const [prefix, setPrefixState] = useState<string>(loadSavedPrefix);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const [lamp1Status, setLamp1Status] = useState<LampPowerState | null>(null);
  const [lamp1Pending, setLamp1Pending] = useState<LampPowerState | null>(null);
  const [lamp1Updated, setLamp1Updated] = useState<Date | null>(null);

  const [lamp2Status, setLamp2Status] = useState<LampPowerState | null>(null);
  const [lamp2Pending, setLamp2Pending] = useState<LampPowerState | null>(null);
  const [lamp2Updated, setLamp2Updated] = useState<Date | null>(null);

  const [tempValue, setTempValue] = useState<number | null>(null);
  const [tempUpdated, setTempUpdated] = useState<Date | null>(null);
  const [tempInvalidNotice, setTempInvalidNotice] = useState<string | null>(null);
  const [tempHistory, setTempHistory] = useState<TemperaturePoint[]>([]);

  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const clientRef = useRef<MqttClient | null>(null);
  const pendingTimeoutsRef = useRef<{ lampu1?: number; lampu2?: number }>({});

  const topics: MqttTopics = useMemo(
    () => ({
      prefix,
      lampu1: `${prefix}/lampu1`,
      lampu2: `${prefix}/lampu2`,
      suhu: `${prefix}/suhu`,
    }),
    [prefix],
  );

  const clearPendingTimeout = useCallback((lampId: LampId) => {
    const existing = pendingTimeoutsRef.current[lampId];
    if (existing !== undefined) {
      window.clearTimeout(existing);
      delete pendingTimeoutsRef.current[lampId];
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    setConnectionStatus('connecting');
    setConnectionError(null);
    setLamp1Status(null);
    setLamp1Pending(null);
    setLamp1Updated(null);
    setLamp2Status(null);
    setLamp2Pending(null);
    setLamp2Updated(null);
    setTempValue(null);
    setTempUpdated(null);
    setTempInvalidNotice(null);
    setTempHistory([]);

    const clientId = `smarthome_web_${Math.random().toString(16).slice(2, 10)}`;
    const client = mqtt.connect(BROKER_URL, {
      clientId,
      clean: true,
      connectTimeout: 8000,
      reconnectPeriod: 3000,
      keepalive: 30,
      protocolVersion: 4,
    });

    clientRef.current = client;

    client.on('connect', () => {
      if (!isMounted) return;
      setConnectionStatus('connected');
      setConnectionError(null);

      client.subscribe(topics.lampu1, { qos: 1 }, (err) => {
        if (err && isMounted) {
          setConnectionError(`Gagal berlangganan ${topics.lampu1}`);
        }
      });
      client.subscribe(topics.lampu2, { qos: 1 }, (err) => {
        if (err && isMounted) {
          setConnectionError(`Gagal berlangganan ${topics.lampu2}`);
        }
      });
      client.subscribe(topics.suhu, { qos: 0 }, (err) => {
        if (err && isMounted) {
          setConnectionError(`Gagal berlangganan ${topics.suhu}`);
        }
      });
    });

    client.on('reconnect', () => {
      if (!isMounted) return;
      setConnectionStatus((prev) => (prev === 'disconnected' ? 'disconnected' : 'connecting'));
    });

    client.on('offline', () => {
      if (!isMounted) return;
      setConnectionStatus('disconnected');
      setConnectionError('Koneksi ke broker terputus. Mencoba menghubungkan ulang setiap 3 detik.');
    });

    client.on('close', () => {
      if (!isMounted) return;
      setConnectionStatus((prev) => (prev === 'connected' ? 'disconnected' : prev));
    });

    client.on('error', (err) => {
      if (!isMounted) return;
      setConnectionStatus('disconnected');
      setConnectionError(err?.message ? `Kesalahan broker: ${err.message}` : 'Gagal terhubung ke broker MQTT.');
    });

    client.on('message', (topic, rawMessage) => {
      if (!isMounted) return;
      const payload = rawMessage.toString().trim();
      const now = new Date();

      if (topic === topics.lampu1) {
        const normalized = payload.toUpperCase();
        if (normalized === 'ON' || normalized === 'OFF') {
          setLamp1Status(normalized);
          setLamp1Pending(null);
          setLamp1Updated(now);
          clearPendingTimeout('lampu1');
        }
        return;
      }

      if (topic === topics.lampu2) {
        const normalized = payload.toUpperCase();
        if (normalized === 'ON' || normalized === 'OFF') {
          setLamp2Status(normalized);
          setLamp2Pending(null);
          setLamp2Updated(now);
          clearPendingTimeout('lampu2');
        }
        return;
      }

      if (topic === topics.suhu) {
        if (payload.length === 0 || !NUMERIC_PAYLOAD_REGEX.test(payload)) {
          setTempInvalidNotice(
            `Data sensor tidak valid diterima ("${payload || 'kosong'}"). Nilai terakhir tetap dipertahankan.`,
          );
          return;
        }
        const parsed = Number(payload);
        if (!Number.isFinite(parsed)) {
          setTempInvalidNotice('Data sensor tidak valid diterima. Nilai terakhir tetap dipertahankan.');
          return;
        }
        setTempValue(parsed);
        setTempUpdated(now);
        setTempInvalidNotice(null);
        setTempHistory((prev) => [...prev.slice(-29), { value: parsed, timestamp: now }]);
      }
    });

    return () => {
      isMounted = false;
      clearPendingTimeout('lampu1');
      clearPendingTimeout('lampu2');
      clientRef.current = null;
      client.end(true);
    };
  }, [topics.lampu1, topics.lampu2, topics.suhu, reconnectNonce, clearPendingTimeout]);

  const publishLampCommand = useCallback(
    (lampId: LampId, command: LampPowerState) => {
      const client = clientRef.current;
      if (!client || !client.connected) {
        setActionFeedback('Broker belum terhubung. Tunggu hingga status Terhubung.');
        return;
      }

      setActionFeedback(null);
      const targetTopic = lampId === 'lampu1' ? topics.lampu1 : topics.lampu2;

      if (lampId === 'lampu1') {
        setLamp1Pending(command);
      } else {
        setLamp2Pending(command);
      }

      clearPendingTimeout(lampId);
      pendingTimeoutsRef.current[lampId] = window.setTimeout(() => {
        if (lampId === 'lampu1') {
          setLamp1Pending(null);
        } else {
          setLamp2Pending(null);
        }
      }, 4000);

      client.publish(targetTopic, command, { qos: 1, retain: true }, (err) => {
        if (err) {
          clearPendingTimeout(lampId);
          if (lampId === 'lampu1') {
            setLamp1Pending(null);
          } else {
            setLamp2Pending(null);
          }
          setActionFeedback(`Gagal mengirim perintah ke ${targetTopic}: ${err.message}`);
        }
      });
    },
    [topics.lampu1, topics.lampu2, clearPendingTimeout],
  );

  const publishTemperatureTest = useCallback(
    (rawValue: string): { ok: boolean; error?: string } => {
      const client = clientRef.current;
      if (!client || !client.connected) {
        return { ok: false, error: 'Broker belum terhubung.' };
      }

      client.publish(topics.suhu, rawValue, { qos: 0, retain: true }, (err) => {
        if (err) {
          setActionFeedback(`Gagal mengirim data suhu uji: ${err.message}`);
        }
      });

      return { ok: true };
    },
    [topics.suhu],
  );

  const updateTopicPrefix = useCallback((nextRawPrefix: string) => {
    const cleaned = sanitizePrefix(nextRawPrefix);
    if (!cleaned) {
      return false;
    }
    try {
      window.localStorage.setItem(PREFIX_STORAGE_KEY, cleaned);
    } catch {
      // Ignore storage write errors
    }
    setPrefixState(cleaned);
    return true;
  }, []);

  const resetTopicPrefix = useCallback(() => {
    try {
      window.localStorage.removeItem(PREFIX_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setPrefixState(DEFAULT_TOPIC_PREFIX);
  }, []);

  const reconnectNow = useCallback(() => {
    setReconnectNonce((n) => n + 1);
  }, []);

  const temperature: TemperatureState = {
    topic: topics.suhu,
    value: tempValue,
    lastUpdated: tempUpdated,
    invalidPayloadNotice: tempInvalidNotice,
    history: tempHistory,
  };

  return {
    brokerUrl: BROKER_URL,
    connectionStatus,
    connectionError,
    actionFeedback,
    topics,
    temperature,
    lampu1: {
      id: 'lampu1' as const,
      label: 'Lampu 1',
      topic: topics.lampu1,
      status: lamp1Status,
      pendingCommand: lamp1Pending,
      lastUpdated: lamp1Updated,
    },
    lampu2: {
      id: 'lampu2' as const,
      label: 'Lampu 2',
      topic: topics.lampu2,
      status: lamp2Status,
      pendingCommand: lamp2Pending,
      lastUpdated: lamp2Updated,
    },
    publishLampCommand,
    publishTemperatureTest,
    updateTopicPrefix,
    resetTopicPrefix,
    reconnectNow,
  };
}
