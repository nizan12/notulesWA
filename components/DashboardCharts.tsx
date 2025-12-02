import React from 'react';

// --- Donut Chart ---

interface DonutData {
  label: string;
  value: number;
  color: string;
}

export const DonutChart: React.FC<{ data: DonutData[], title?: string }> = ({ data, title }) => {
  const total = data.reduce((acc, cur) => acc + cur.value, 0);
  let cumulativePercent = 0;

  const getCoordinatesForPercent = (percent: number) => {
    const x = Math.cos(2 * Math.PI * percent);
    const y = Math.sin(2 * Math.PI * percent);
    return [x, y];
  };

  if (total === 0) {
    return (
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center h-full min-h-[300px] w-full">
        {title && <h3 className="text-lg font-bold text-slate-900 mb-6 self-start">{title}</h3>}
        <div className="flex-1 flex items-center justify-center">
           <p className="text-slate-400">Belum ada data untuk ditampilkan</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col h-full w-full">
      {title && <h3 className="text-lg font-bold text-slate-900 mb-6 shrink-0">{title}</h3>}
      
      <div className="flex flex-col sm:flex-row items-center justify-center gap-8 flex-1">
        {/* SVG Chart */}
        <div className="relative w-40 h-40 sm:w-48 sm:h-48 shrink-0">
          <svg viewBox="-1 -1 2 2" className="transform -rotate-90 w-full h-full">
            {data.map((slice, i) => {
              if (slice.value === 0) return null;
              
              const startPercent = cumulativePercent;
              const slicePercent = slice.value / total;
              cumulativePercent += slicePercent;
              const endPercent = cumulativePercent;

              // If singular slice (100%), draw circle
              if (slicePercent === 1) {
                return (
                  <circle key={i} cx="0" cy="0" r="0.8" fill="none" stroke={slice.color} strokeWidth="0.4" />
                );
              }

              const [startX, startY] = getCoordinatesForPercent(startPercent);
              const [endX, endY] = getCoordinatesForPercent(endPercent);
              const largeArcFlag = slicePercent > 0.5 ? 1 : 0;

              const pathData = [
                `M ${startX} ${startY}`, // Move
                `A 1 1 0 ${largeArcFlag} 1 ${endX} ${endY}`, // Arc
                `L 0 0`, // Line to center
              ].join(' ');

              return (
                <path
                  key={i}
                  d={pathData}
                  fill={slice.color}
                  className="transition-all duration-300 hover:opacity-90"
                />
              );
            })}
             {/* Inner White Circle to make it a Donut */}
             <circle cx="0" cy="0" r="0.6" fill="white" />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
            <span className="text-xl sm:text-2xl font-bold text-slate-800">{total}</span>
            <span className="text-[10px] sm:text-xs text-slate-500 uppercase">Total</span>
          </div>
        </div>

        {/* Legend */}
        <div className="w-full space-y-3 pr-1">
          {data.map((item, i) => (
            <div key={i} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }}></span>
                <span className="text-slate-600 truncate" title={item.label}>{item.label}</span>
              </div>
              <span className="font-semibold text-slate-900 ml-2 shrink-0">{item.value} ({Math.round((item.value/total)*100)}%)</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};


// --- Bar Chart ---

interface BarData {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarData[];
  title?: string;
  color?: string;
  headerAction?: React.ReactNode;
}

export const BarChart: React.FC<BarChartProps> = ({ data, title, color = "bg-blue-500", headerAction }) => {
  const maxValue = Math.max(...data.map(d => d.value), 1); // Avoid div by zero

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col h-full w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4 shrink-0">
        {title && <h3 className="text-lg font-bold text-slate-900">{title}</h3>}
        {headerAction && <div className="flex items-center gap-2">{headerAction}</div>}
      </div>
      
      {data.length === 0 ? (
        <div className="flex-1 flex items-center justify-center min-h-[200px]">
           <p className="text-slate-400">Belum ada data statistik</p>
        </div>
      ) : (
        <div className="flex-1 w-full overflow-hidden flex flex-col min-h-0">
          <div className="flex-1 overflow-x-auto pb-2">
            <div className="h-full min-w-[500px] flex flex-col">
              {/* Increased top padding (pt-12) to allow space for tooltip when bar is 100% */}
              <div className="flex-1 flex items-end gap-2 md:gap-4 pt-12 pb-2 border-b border-slate-100 min-h-[150px]">
                {data.map((item, index) => {
                  const heightPercent = (item.value / maxValue) * 100;
                  return (
                    <div key={index} className="flex-1 flex flex-col justify-end items-center group relative h-full">
                      {/* Tooltip value - Positioned dynamically above the bar */}
                      <div 
                        className="absolute bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity z-10 whitespace-nowrap pointer-events-none left-1/2 -translate-x-1/2 mb-1"
                        style={{ bottom: `${heightPercent || 1}%` }} 
                      >
                        {item.label}: {item.value}
                        {/* Little arrow at bottom of tooltip */}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
                      </div>
                      
                      {/* The Bar */}
                      <div 
                        className={`w-full max-w-[40px] rounded-t-md ${color} opacity-80 group-hover:opacity-100 transition-all duration-500 ease-out`}
                        style={{ height: `${heightPercent || 1}%` }} 
                      ></div>
                    </div>
                  );
                })}
              </div>
              {/* Labels */}
              <div className="flex gap-2 md:gap-4 mt-2">
                {data.map((item, index) => (
                  <div key={index} className="flex-1 text-center">
                    <p className="text-[10px] md:text-xs text-slate-500 truncate px-1" title={item.label}>
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};