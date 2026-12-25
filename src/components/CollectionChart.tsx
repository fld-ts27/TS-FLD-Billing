import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { useEffect, useRef } from 'react';
import type { BillAssignmentRecord, BillRecord, Language } from '../types';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

interface CollectionChartProps {
  bills: BillRecord[];
  assignments: BillAssignmentRecord[];
  lang: Language;
}

export function CollectionChart({ bills, assignments, lang }: CollectionChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const activeBills = bills.filter((b) => b.status !== 'archived');
    const labels = activeBills.map((b) => (lang === 'th' ? b.nameTh : b.nameEn));
    const verifiedData = activeBills.map((b) =>
      assignments
        .filter((a) => a.billId === b.id)
        .reduce((sum, a) => sum + a.verifiedAmountPaid, 0)
    );
    const outstandingData = activeBills.map((b) =>
      assignments
        .filter((a) => a.billId === b.id)
        .reduce((sum, a) => sum + a.outstandingBalance, 0)
    );

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: lang === 'th' ? 'ชำระแล้ว (ยืนยัน)' : 'Verified Paid (฿)',
            data: verifiedData,
            backgroundColor: '#7564C8',
            borderRadius: 8,
            maxBarThickness: 36,
          },
          {
            label: lang === 'th' ? 'ยอดค้างชำระ' : 'Outstanding (฿)',
            data: outstandingData,
            backgroundColor: '#F6C2D4',
            borderRadius: 8,
            maxBarThickness: 36,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: 'Poppins, Noto Sans Thai, sans-serif', size: 12 },
              color: '#30354B',
              usePointStyle: true,
              boxWidth: 8,
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ฿${Number(ctx.raw || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: {
              color: '#646B84',
              font: { family: 'Poppins, Noto Sans Thai, sans-serif', size: 11 },
            },
          },
          y: {
            stacked: true,
            grid: { color: '#EEF0F7' },
            ticks: {
              color: '#646B84',
              callback: (val) => `฿${val}`,
            },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [bills, assignments, lang]);

  return (
    <div className="relative h-72 w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}
