import { Text } from '@mantine/core';

export function CalendarWidget() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = Array.from({ length: firstDay }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
  return (
    <div>
      <Text size="sm" fw={600} mb="xs">
        {year}年{month + 1}月
      </Text>
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((weekday) => (
          <Text key={weekday} size="xs" py={4}>
            {weekday}
          </Text>
        ))}
        {cells.map((day, index) => (
          <div key={`${index}-${day ?? 'empty'}`} className="flex h-7 items-center justify-center">
            {day === null ? null : (
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                  day === now.getDate()
                    ? 'bg-[var(--mantine-primary-color-filled)] font-semibold text-white'
                    : ''
                }`}
              >
                {day}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
