// Only public content and generic sign-in destinations belong in the site bundle.
export const sections = [
  { title: 'Public', apps: [
    { title: 'Little Wins Arcade', href: '/games/', icon: 'Gamepad2', color: '#dfd2ff', detail: '34 games for kids and families', id: 'games' },
    { title: 'Little Wins Storybooks', href: '/stories/', icon: 'BookOpen', color: '#f6d8e8', detail: 'Read stories or play family recordings' },
  ] },
  { title: 'My apps', apps: [
    { title: 'Family Storybooks', href: '/family-books', icon: 'BookOpen', color: '#f6d8e8', detail: 'Your private illustrated family books' },
    { title: 'Family Goals', href: '/goals', icon: 'Target', color: '#ffe99e', detail: 'Daily check-ins and weekly targets' },
    { title: 'Rental Brain', href: '/rentals', icon: 'Building2', color: '#cce5ff', detail: 'Properties, reminders and finances' },
    { title: 'Library Tracker', href: '/library', icon: 'BookOpen', color: '#d4edda', detail: 'Track book due dates and pickup deadlines' },
    { title: 'Reminders', href: '/parent/reminders', icon: 'Bell', color: '#ffe0c5', detail: 'To-dos and upcoming deadlines' },
  ] },
];
export const workouts = { title: "Today's Workout", href: '/workout/', icon: 'Dumbbell', color: '#ffd6c5', detail: 'Your training plan and history' };
