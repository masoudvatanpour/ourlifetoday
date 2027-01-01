// Only public content and generic sign-in destinations belong in the site bundle.
export const sections = [
  { title: 'Public', apps: [
    { title: 'Little Wins Arcade', href: '/games/', icon: 'Gamepad2', color: '#c9b5fa', detail: '26 games for kids and families', id: 'games' },
    { title: 'Yearly Goals', href: '/2027-goals', icon: 'CalendarDays', color: '#ffdc73', detail: 'Track your goals and share a scorecard' },
    { title: 'Dice Roller', href: '/dice', icon: 'Dices', color: '#ffbd85', detail: 'Roll one die or several, hold dice and see the total' },
  ] },
  { title: 'My apps', apps: [
    { title: 'Family Goals', href: '/goals', icon: 'Target', color: '#80e0ce', detail: 'Daily check-ins and weekly targets' },
    { title: 'Rental Brain', href: '/rentals', icon: 'Building2', color: '#c9b5fa', detail: 'Properties, reminders and finances' },
    { title: 'Library Tracker', href: '/library', icon: 'BookOpen', color: '#c5e98a', detail: 'Track book due dates and pickup deadlines' },
    { title: 'Counters', href: '/counters', icon: 'Hash', color: '#ffaba5', detail: 'Daily counters' },
    { title: 'Reminders', href: '/parent/reminders', icon: 'Bell', color: '#80e0ce', detail: 'To-dos and upcoming deadlines' },
  ] },
];
export const workouts = { title: "Today's Workout", href: '/workout/', icon: 'Dumbbell', color: '#ffbd85', detail: 'Your training plan and history' };
