/** The project icon set, hand-drawn on a 24-unit grid with a 1.75 stroke. */
export const ICON_PATHS = {
  map: "M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5l-6-2ZM9 4.5v13M15 6.5v13",
  sprout: "M12 21v-8M12 13c0-3.6-2.6-6-7-6 0 4 2.6 6 7 6ZM12 16c0-3 2.4-5.2 7-5.2 0 3.4-2.6 5.2-7 5.2Z",
  chart: "M4 4v16h16M8.5 16v-4M13 16V8M17.5 16v-6.5",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c.4-3.6 2.8-5.8 6-5.8s5.6 2.2 6 5.8M16 4.4a3.5 3.5 0 0 1 0 6.3M18 14.6c1.8.8 2.8 2.6 3 5.4",
  calendar: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4",
  chevronDown: "m6 9.5 6 6 6-6",
  chevronLeft: "m14.5 6-6 6 6 6",
  chevronRight: "m9.5 6 6 6-6 6",
  arrowRight: "M4.5 12h15M13.5 6l6 6-6 6",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  reset: "M4.5 9V4.5M4.5 4.5H9M4.5 4.5l5 5M19.5 15v4.5M19.5 19.5H15M19.5 19.5l-5-5",
  share: "M12 15V4M7.5 8.5 12 4l4.5 4.5M5 13v6.5h14V13",
  check: "m5 12.5 4.5 4.5L19 7.5",
  send: "M4 12 20 4.5 15.5 20l-3.5-6.5L4 12ZM12 13.5 20 4.5",
  alert: "M12 4 2.8 20h18.4L12 4ZM12 10v5M12 17.5v.5",
  drop: "M12 3.5s-6.5 6.6-6.5 11a6.5 6.5 0 0 0 13 0c0-4.4-6.5-11-6.5-11Z",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  copy: "M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9",
  book: "M12 6.5C10 5 7.2 4.5 3.5 4.5v14c3.7 0 6.5.5 8.5 2 2-1.5 4.8-2 8.5-2v-14c-3.7 0-6.5.5-8.5 2ZM12 6.5v14",
  message: "M4 5h16v11H9.5L5 20v-4H4V5Z",
} as const;

export type IconName = keyof typeof ICON_PATHS;
