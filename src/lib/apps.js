export const sections = [
  {
    title: 'Games',
    apps: [
      { title: 'Little Wins Arcade', href: '/games/', icon: 'Gamepad2', color: '#dfd2ff', detail: '34 games for kids and families', id: 'games' },
    ],
  },
  {
    title: 'Storybooks',
    apps: [
      { title: 'Little Wins Storybooks', href: '/stories/', icon: 'BookOpen', color: '#f6d8e8', detail: 'Illustrated stories to read or listen to' },
    ],
  },
  {
    title: 'Health',
    apps: [
      { title: "Today's Workout", href: '/workout/', icon: 'Dumbbell', color: '#ffd6c5', detail: 'CrossFit Kenmore — today, tomorrow & history' },
    ],
  },
  {
    title: 'Work',
    apps: [
      { title: 'Security Vulnerability TLDR', href: 'https://pulse-security-digest-4k7.masoud-vatanpour.chatgpt.site', icon: 'ShieldCheck', color: '#cce5ff', detail: 'Pulse daily briefing · ChatGPT sign-in' },
    ],
  },
  {
    title: 'Family apps',
    apps: [
      { title: 'Family OS', signedInOnly: true, href: 'https://family.ourlifetoday.com', icon: 'CalendarDays', color: '#d4f1dd', detail: 'Schedules, tasks and daily plans' },
      { title: 'Family Goals', requiresSignIn: true, href: '/goals', icon: 'Target', color: '#ffe99e', detail: 'Daily check-ins and weekly targets' },
      { title: 'Meal Planner', signedInOnly: true, href: 'https://meals.ourlifetoday.com', icon: 'ChefHat', color: '#ffe0c5', detail: 'Weekly meals, recipes and shopping lists' },
      { title: 'Rental Brain', requiresSignIn: true, href: '/rentals', icon: 'Building2', color: '#cce5ff', detail: 'Properties, reminders and finances', ownerOnly: true },
      { title: 'Reminders', requiresSignIn: true, href: '/parent/reminders', icon: 'Bell', color: '#ffe0c5', detail: 'What Muse is tracking for you' },
    ],
  },
  {
    title: 'Business demos',
    apps: [
      { title: 'Storekeeper', href: '/apps/storekeeper/', icon: 'ShoppingCart', color: '#c7efdb', detail: 'Grocery invoices and inventory' },
      { title: 'Auto Service Copilot', href: '/apps/auto/', icon: 'Car', color: '#cce5ff', detail: 'Appointments, inspections and estimates' },
      { title: 'Turnkey Clean', href: '/apps/clean/', icon: 'Sparkles', color: '#dfd2ff', detail: 'Move-out cleaning quotes and bookings' },
      { title: 'Pete’s Handyman Help', href: '/apps/handyman/', icon: 'Wrench', color: '#ffd6c5', detail: 'Home repairs and quote requests' },
    ],
  },
];
