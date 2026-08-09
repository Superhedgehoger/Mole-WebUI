import React, { useState, useEffect, useRef } from 'react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell 
} from 'recharts';
import { ShieldCheck, Cpu, HardDrive, Activity, Wifi } from 'lucide-react';

export function DashboardView() {
  const [status, setStatus] = useState<any>(null);
  const [coreData, setCoreData] = useState<Array<{ name: string; val: number }>>([]);
  const [networkData, setNetworkData] = useState<Array<{ time: string; in: number; out: number }>>([]);
  const [diskData, setDiskData] = useState<Array<{ time: string; read: number; write: number }>>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let retryTimer: number | undefined;
    let disposed = false;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host || 'localhost:3001';
      ws = new WebSocket(`${protocol}//${host}/ws?channel=status`);

      ws.onopen = () => setConnected(false);
      ws.onclose = () => {
        setConnected(false);
        if (!disposed) retryTimer = window.setTimeout(connect, 1500);
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'status' && msg.data) {
            const d = msg.data;
            setStatus(d);
            setConnected(true);

            const perCore = d.cpu?.per_core;
            if (Array.isArray(perCore) && perCore.length > 0) {
              const pCount = d.cpu?.p_core_count ?? 0;
              setCoreData(perCore.map((val: number, idx: number) => ({
                name: idx < pCount ? `P${idx + 1}` : `E${idx - pCount + 1}`,
                val: Math.round(val ?? 0)
              })));
            }

            const net0 = Array.isArray(d.network) ? d.network[0] : null;
            if (net0) {
              setNetworkData((prev) => [
                ...prev.slice(-7),
                {
                  time: new Date().toLocaleTimeString().split(' ')[0],
                  in: Math.round((net0.rx_rate_mbs ?? 0) * 1024),
                  out: Math.round((net0.tx_rate_mbs ?? 0) * 1024)
                }
              ]);
            }

            if (d.disk_io) {
              setDiskData((prev) => [
                ...prev.slice(-7),
                {
                  time: new Date().toLocaleTimeString().split(' ')[0],
                  read: Math.round(d.disk_io.read_rate ?? 0),
                  write: Math.round(d.disk_io.write_rate ?? 0)
                }
              ]);
            }
          }
        } catch {
          setConnected(false);
        }
      };
    };

    connect();
    return () => {
      disposed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      ws?.close();
    };
  }, []);

  const healthScore = status?.health_score ?? status?.healthScore ?? null;
  const chartHealthScore = typeof healthScore === 'number' ? healthScore : 0;
  const cpuAvg = status?.cpu?.usage != null
    ? Math.round(status.cpu.usage)
    : coreData.length
    ? Math.round(coreData.reduce((acc, c) => acc + c.val, 0) / coreData.length)
    : null;
  const memUsedBytes = status?.memory?.used ?? 0;
  const memTotalBytes = status?.memory?.total ?? 0;
  const memUsedGB = memTotalBytes > 0 ? (memUsedBytes / (1024 ** 3)).toFixed(1) : '—';
  const memPct = status?.memory?.used_percent != null ? Math.round(status.memory.used_percent) : 0;

  // Disk storage from real disks[] array
  const disk0 = Array.isArray(status?.disks) && status.disks.length > 0 ? status.disks[0] : null;
  const diskUsedPct = disk0 ? Math.round(disk0.used_percent) : 0;
  const diskUsedGB = disk0 ? (disk0.used / (1024 ** 3)).toFixed(0) : '—';
  const diskTotalGB = disk0 ? (disk0.total / (1024 ** 3)).toFixed(0) : '—';

  // CPU detail
  const coreCount = status?.cpu?.core_count ?? coreData.length;
  const pCoreCount = status?.cpu?.p_core_count ?? 0;
  const eCoreCount = status?.cpu?.e_core_count ?? 0;

  return (
    <div className="p-6 md:p-8 flex-1 flex flex-col gap-6">
      <div className="flex items-center justify-between mb-2 border-b border-outline-variant/30 pb-4">
        <div className="flex items-center gap-3 font-mono text-sm text-on-surface-variant">
          <span className="text-on-surface-variant/50">&gt;</span>
          <span>mo status --json --live<span className="terminal-cursor !w-1.5 !h-4"></span></span>
        </div>
        <div className="bg-primary/10 border border-primary/20 rounded-full px-3 py-1 flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${connected ? 'bg-primary animate-pulse' : 'bg-amber-500'}`}></div>
          <span className="font-label text-xs font-bold text-primary">
            {connected ? '实时监测中 (已连接引擎)' : '正在连接实时引擎'}
          </span>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-full">
        <div className="md:col-span-4 flex flex-col gap-6">
          <div className="glass-panel rounded-xl p-6 flex flex-col items-center justify-center flex-1 min-h-[300px] relative">
            <div className="absolute top-4 left-4 flex gap-1.5">
              <div className="w-2 h-2 rounded-full bg-outline-variant"></div>
              <div className="w-2 h-2 rounded-full bg-outline-variant"></div>
              <div className="w-2 h-2 rounded-full bg-outline-variant"></div>
            </div>
            <h3 className="font-headline font-bold text-lg text-on-surface absolute top-4">系统综合评分</h3>
            
            <div className="w-48 h-48 relative mt-6">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[{ value: chartHealthScore }, { value: 100 - chartHealthScore }]}
                    innerRadius="75%"
                    outerRadius="100%"
                    startAngle={90}
                    endAngle={-270}
                    dataKey="value"
                    stroke="none"
                  >
                    <Cell fill="var(--color-primary)" />
                    <Cell fill="var(--color-surface-container-high)" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-5xl font-bold text-primary">{healthScore ?? '—'}</span>
                <span className="font-body text-sm text-on-surface-variant">分 / 100</span>
              </div>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="glass-panel rounded-xl p-5 flex flex-col justify-center">
              <span className="font-label text-xs text-on-surface-variant uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-primary" /> 存储使用率
              </span>
              <span className="font-display text-2xl font-bold text-on-surface mb-1">{diskUsedPct}%</span>
              <span className="font-mono text-[10px] text-on-surface-variant mb-2">{diskUsedGB} / {diskTotalGB} GB</span>
              <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-500 ${diskUsedPct > 85 ? 'bg-error' : diskUsedPct > 70 ? 'bg-tertiary' : 'bg-primary'}`} style={{ width: `${Math.min(diskUsedPct, 100)}%` }}></div>
              </div>
            </div>
            <div className="glass-panel rounded-xl p-5 flex flex-col justify-center">
              <span className="font-label text-xs text-on-surface-variant uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-tertiary" /> 内存使用率
              </span>
              <span className="font-display text-2xl font-bold text-on-surface mb-3">{memUsedGB} GB</span>
              <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex">
                <div className="h-full bg-tertiary rounded-full transition-all duration-500" style={{ width: `${Math.min(memPct, 100)}%` }}></div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="md:col-span-8 flex flex-col gap-6">
          <div className="glass-panel rounded-xl p-6 flex flex-col flex-1 min-h-[300px] relative">
            <div className="absolute top-4 left-4 flex gap-1.5">
              <div className="w-2 h-2 rounded-full bg-outline-variant"></div>
              <div className="w-2 h-2 rounded-full bg-outline-variant"></div>
              <div className="w-2 h-2 rounded-full bg-outline-variant"></div>
            </div>
            <div className="flex justify-between items-center ml-10 mb-6">
              <h3 className="font-headline font-bold text-lg text-on-surface flex items-end gap-2">
                多核 CPU 频率与负载分布 <span className="font-body text-sm font-normal text-on-surface-variant mb-0.5">({coreCount} 核心 · P{pCoreCount}+E{eCoreCount})</span>
              </h3>
              <div className="flex items-center gap-2">
                <div className={`rounded-full px-3 py-1 font-mono text-xs font-bold flex items-center gap-1.5 ${cpuAvg > 80 ? 'bg-error/15 text-error' : cpuAvg > 50 ? 'bg-tertiary/15 text-tertiary' : 'bg-primary/10 text-primary'}`}>
                  <Cpu className="w-3 h-3" /> CPU 负荷 {cpuAvg == null ? '—' : `${cpuAvg}%`}
                </div>
                <div className="bg-primary/10 rounded-full px-3 py-1 font-mono text-xs font-semibold text-primary">实时监控中</div>
              </div>
            </div>
            
            <div className="flex-1 w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={coreData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--color-on-surface-variant)' }} dy={10} />
                  <Bar dataKey="val" radius={[4, 4, 0, 0]}>
                    {coreData.map((entry, index) => {
                      let fill = 'var(--color-primary)';
                      if (entry.val > 85) fill = 'var(--color-error)';
                      else if (entry.val > 65) fill = 'var(--color-tertiary)';
                      return <Cell key={`cell-${index}`} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-6 flex-1 min-h-[200px]">
            <div className="glass-panel rounded-xl p-6 flex flex-col justify-between">
              <h3 className="font-headline font-bold text-lg text-on-surface mb-2 flex items-center gap-2">
                <Wifi className="w-4 h-4 text-primary" /> 网络吞吐量 (I/O)
              </h3>
              <div className="h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={networkData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                    <Line type="monotone" dataKey="in" stroke="var(--color-primary)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="out" stroke="var(--color-outline-variant)" strokeWidth={2.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-between mt-4 border-t border-outline-variant/30 pt-4">
                <div>
                  <div className="font-label text-[10px] text-on-surface-variant uppercase mb-1">下行速率 (KB/S)</div>
                  <div className="font-display text-xl font-bold text-primary">{networkData[networkData.length - 1]?.in ?? '—'}</div>
                </div>
                <div className="text-right">
                  <div className="font-label text-[10px] text-on-surface-variant uppercase mb-1">上行速率 (KB/S)</div>
                  <div className="font-display text-xl font-bold text-on-surface">{networkData[networkData.length - 1]?.out ?? '—'}</div>
                </div>
              </div>
            </div>
            
            <div className="glass-panel rounded-xl p-6 flex flex-col justify-between">
              <h3 className="font-headline font-bold text-lg text-on-surface mb-2 flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-tertiary" /> 磁盘读写 (I/O)
              </h3>
              <div className="h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={diskData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                    <Line type="monotone" dataKey="read" stroke="var(--color-tertiary)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="write" stroke="var(--color-outline-variant)" strokeWidth={2.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-between mt-4 border-t border-outline-variant/30 pt-4">
                <div>
                  <div className="font-label text-[10px] text-on-surface-variant uppercase mb-1">读取速度 (MB/S)</div>
                  <div className="font-display text-xl font-bold text-tertiary">{diskData[diskData.length - 1]?.read ?? '—'}</div>
                </div>
                <div className="text-right">
                  <div className="font-label text-[10px] text-on-surface-variant uppercase mb-1">写入速度 (MB/S)</div>
                  <div className="font-display text-xl font-bold text-on-surface">{diskData[diskData.length - 1]?.write ?? '—'}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
