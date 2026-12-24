// Only public content and generic sign-in destinations belong in the site bundle.
export const sections = [
  { title: 'Public', apps: [
    { title: 'Little Wins Arcade', href: '/games/', icon: 'Gamepad2', color: '#dfd2ff', detail: '35 games for kids and families', id: 'games' },
    { title: 'Dice Roller', href: '/dice', icon: 'Dices', color: '#fde7c7', detail: 'Roll one die or several, hold dice and keep a session history' },
  ] },
  { title: 'My apps', apps: [
    { title: 'Family Goals', href: '/goals', icon: 'Target', color: '#ffe99e', detail: 'Daily check-ins and weekly targets' },
    { title: 'Rental Brain', href: '/rentals', icon: 'Building2', color: '#cce5ff', detail: 'Properties, reminders and finances' },
    { title: 'Library Tracker', href: '/library', icon: 'BookOpen', color: '#d4edda', detail: 'Track book due dates and pickup deadlines' },
    { title: 'Benefits Hub', href: '/benefits', icon: 'Wallet', color: '#d7e9df', detail: 'Contributions, coverage and deadlines', privateOnly: true },
    { title: 'Counters', href: '/counters', icon: 'Hash', color: '#dce8fd', detail: 'Daily counters' },
    { title: 'Reminders', href: '/parent/reminders', icon: 'Bell', color: '#ffe0c5', detail: 'To-dos and upcoming deadlines' },
  ] },
];
export const workouts = { title: "Today's Workout", href: '/workout/', icon: 'Dumbbell', color: '#ffd6c5', detail: 'Your training plan and history' };
