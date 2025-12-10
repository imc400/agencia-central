import React from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';

interface MonthNavigatorProps {
  viewDate: Date;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday?: () => void;
  showTodayButton?: boolean;
  compact?: boolean;
}

export const MonthNavigator: React.FC<MonthNavigatorProps> = ({
  viewDate,
  onPrevMonth,
  onNextMonth,
  onToday,
  showTodayButton = true,
  compact = false,
}) => {
  const viewMonthLabel = viewDate.toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric',
  });

  const isCurrentMonth = () => {
    const today = new Date();
    return (
      viewDate.getMonth() === today.getMonth() &&
      viewDate.getFullYear() === today.getFullYear()
    );
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 shadow-sm">
        <button
          onClick={onPrevMonth}
          className="p-2 hover:bg-slate-50 rounded-l-lg text-slate-500 transition"
        >
          <ChevronLeft size={16} />
        </button>
        <div className="flex items-center gap-2 px-2 min-w-[130px] justify-center">
          <Calendar size={14} className="text-indigo-600" />
          <span className="font-medium text-slate-700 capitalize text-sm">
            {viewMonthLabel}
          </span>
        </div>
        <button
          onClick={onNextMonth}
          className="p-2 hover:bg-slate-50 rounded-r-lg text-slate-500 transition"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 bg-white p-1.5 rounded-lg border border-slate-200 shadow-sm">
      <button
        onClick={onPrevMonth}
        className="p-2 hover:bg-slate-50 rounded text-slate-500 transition"
        title="Mes anterior"
      >
        <ChevronLeft size={18} />
      </button>

      <div className="flex items-center gap-2 px-2 min-w-[160px] justify-center">
        <Calendar size={16} className="text-indigo-600" />
        <span className="font-bold text-slate-700 capitalize text-sm">
          {viewMonthLabel}
        </span>
      </div>

      <button
        onClick={onNextMonth}
        className="p-2 hover:bg-slate-50 rounded text-slate-500 transition"
        title="Mes siguiente"
      >
        <ChevronRight size={18} />
      </button>

      {showTodayButton && !isCurrentMonth() && onToday && (
        <button
          onClick={onToday}
          className="ml-2 px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition"
        >
          Hoy
        </button>
      )}
    </div>
  );
};

// Hook personalizado para manejar la navegación de meses
export function useMonthNavigation(initialDate: Date = new Date()) {
  const [viewDate, setViewDate] = React.useState(initialDate);

  const handlePrevMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  const handleToday = () => {
    setViewDate(new Date());
  };

  const getYearMonth = () => {
    const year = viewDate.getFullYear();
    const month = String(viewDate.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  };

  return {
    viewDate,
    setViewDate,
    handlePrevMonth,
    handleNextMonth,
    handleToday,
    getYearMonth,
  };
}
