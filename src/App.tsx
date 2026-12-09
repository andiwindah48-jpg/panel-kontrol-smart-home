import { useState } from 'react';
import { Box, Sliders, SlidersHorizontal } from 'lucide-react';
import { ConnectionBanner } from './components/ConnectionBanner';
import { DigitalTwinRoom } from './components/DigitalTwinRoom';
import { LampControlCard } from './components/LampControlCard';
import { NodeMcuCodeGenerator } from './components/NodeMcuCodeGenerator';
import { TemperatureCard } from './components/TemperatureCard';
import { TopicSettingsPanel } from './components/TopicSettingsPanel';
import { VoiceControlBar } from './components/VoiceControlBar';
import { useMqttSmartHome } from './hooks/useMqttSmartHome';
import type { ParsedVoiceAction } from './utils/voiceCommandParser';

type ActiveTab = 'control' | 'twin3d';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('control');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [acOn, setAcOn] = useState(true);
  const [acSwing, setAcSwing] = useState(true);

  const {
    brokerUrl,
    connectionStatus,
    connectionError,
    actionFeedback,
    topics,
    temperature,
    lampu1,
    lampu2,
    publishLampCommand,
    publishTemperatureTest,
    updateTopicPrefix,
    resetTopicPrefix,
    reconnectNow,
  } = useMqttSmartHome();

  const handleVoiceAction = (action: ParsedVoiceAction) => {
    switch (action.type) {
      case 'lamp':
        publishLampCommand(action.lampId, action.command);
        break;
      case 'all_lamps':
        publishLampCommand('lampu1', action.command);
        publishLampCommand('lampu2', action.command);
        break;
      case 'ac':
        setAcOn(action.on);
        break;
      case 'ac_swing':
        setAcSwing(action.swing);
        break;
      case 'tab':
        setActiveTab(action.tab);
        break;
      case 'temperature':
        publishTemperatureTest(action.value.toFixed(1));
        break;
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 truncate">
            Panel Kontrol Smart Home
          </h1>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 cursor-pointer ${
              settingsOpen
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pengaturan Topik</span>
          </button>
        </div>
      </header>

      {/* Main Dashboard Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-5">
          {/* 1. Connection Status Banner (persistent across tabs) */}
          <ConnectionBanner
            status={connectionStatus}
            brokerUrl={brokerUrl}
            errorMessage={connectionError}
            actionFeedback={actionFeedback}
            onReconnect={reconnectNow}
          />

          {/* Collapsible Topic Config & Broker Test Panel */}
          {settingsOpen && (
            <TopicSettingsPanel
              isOpen={settingsOpen}
              topics={topics}
              connectionStatus={connectionStatus}
              onClose={() => setSettingsOpen(false)}
              onUpdatePrefix={updateTopicPrefix}
              onResetPrefix={resetTopicPrefix}
              onPublishTestTemp={publishTemperatureTest}
            />
          )}

          {/* Voice Control Bar (persistent across tabs) */}
          <VoiceControlBar onExecuteAction={handleVoiceAction} />

          {/* Segmented Tab Switcher: Panel Kontrol vs Digital Twin 3D */}
          <div
            role="tablist"
            aria-label="Navigasi Tampilan Smart Home"
            className="inline-flex w-full sm:w-auto self-start items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'control'}
              onClick={() => setActiveTab('control')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 cursor-pointer ${
                activeTab === 'control'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders className="h-4 w-4" aria-hidden="true" />
              <span>Panel Kontrol</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'twin3d'}
              onClick={() => setActiveTab('twin3d')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 cursor-pointer ${
                activeTab === 'twin3d'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Box className="h-4 w-4" aria-hidden="true" />
              <span>Digital Twin 3D</span>
            </button>
          </div>

          {/* Tab 1: Panel Kontrol & Generator NodeMCU */}
          {activeTab === 'control' && (
            <div
              role="tabpanel"
              aria-label="Panel Kontrol"
              className="mx-auto w-full max-w-3xl flex flex-col gap-4 sm:gap-5"
            >
              <TemperatureCard
                temperature={temperature}
                connectionStatus={connectionStatus}
                onSimulateTemperature={publishTemperatureTest}
              />

              <LampControlCard
                device={lampu1}
                connectionStatus={connectionStatus}
                onCommand={(cmd) => publishLampCommand('lampu1', cmd)}
              />

              <LampControlCard
                device={lampu2}
                connectionStatus={connectionStatus}
                onCommand={(cmd) => publishLampCommand('lampu2', cmd)}
              />

              <NodeMcuCodeGenerator topics={topics} />
            </div>
          )}

          {/* Tab 2: Digital Twin 3D */}
          {activeTab === 'twin3d' && (
            <div role="tabpanel" aria-label="Digital Twin 3D" className="w-full">
              <DigitalTwinRoom
                lamp1On={lampu1.status === 'ON'}
                lamp2On={lampu2.status === 'ON'}
                acOn={acOn}
                acSwing={acSwing}
                temperature={temperature.value}
                connected={connectionStatus === 'connected'}
                onToggleLamp={publishLampCommand}
                onToggleAc={() => setAcOn((prev) => !prev)}
                onToggleAcSwing={() => setAcSwing((prev) => !prev)}
              />
            </div>
          )}
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mx-auto w-full max-w-5xl px-4 pb-8 pt-2 sm:px-6">
        <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>MQTT WebSocket Secure (WSS)</span>
          <span className="font-mono text-slate-500 truncate max-w-full">
            Namespace: {topics.prefix}
          </span>
        </div>
      </footer>
    </div>
  );
}
