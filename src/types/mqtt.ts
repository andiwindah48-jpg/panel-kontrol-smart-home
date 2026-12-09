export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export type LampPowerState = 'ON' | 'OFF';

export type LampId = 'lampu1' | 'lampu2';

export interface LampDeviceState {
  id: LampId;
  label: string;
  topic: string;
  status: LampPowerState | null;
  pendingCommand: LampPowerState | null;
  lastUpdated: Date | null;
}

export interface TemperaturePoint {
  value: number;
  timestamp: Date;
}

export interface TemperatureState {
  topic: string;
  value: number | null;
  lastUpdated: Date | null;
  invalidPayloadNotice: string | null;
  history: TemperaturePoint[];
}

export interface MqttTopics {
  prefix: string;
  lampu1: string;
  lampu2: string;
  suhu: string;
}
