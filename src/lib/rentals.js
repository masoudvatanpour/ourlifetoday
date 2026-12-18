export const types = ['Reminder', 'Maintenance', 'Income', 'Expense', 'Appliance'];
export const money = value => Number(value).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export function portfolio(properties, entries, date) {
  const pending = entries.filter(e => e.kind === 'Reminder' && !e.done)
    .sort((a, b) => a.date.localeCompare(b.date));
  const month = date.slice(0, 7);
  let income = 0, expenses = 0;
  for (const entry of entries) {
    if (!entry.date.startsWith(month)) continue;
    if (entry.kind === 'Income') income += Number(entry.amount);
    if (entry.kind === 'Expense' || entry.kind === 'Maintenance') expenses += Number(entry.amount);
  }
  return {
    pending, income, expenses, net: income - expenses,
    rent: properties.reduce((sum, p) => sum + Number(p.monthly_rent), 0),
    overdue: pending.filter(e => e.date < date).length,
  };
}
