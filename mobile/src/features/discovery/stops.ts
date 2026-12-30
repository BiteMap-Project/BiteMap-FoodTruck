// Preview only. The eventual API, not the phone clock, determines serving status.
export const sampleStops = [
  {
    name: 'Spicy Food', cuisine: 'Indian', venue: 'CSUN Library Lawn',
    hours: '11 AM – 2 PM', serving: true,
    pickup: 'Find the orange truck on the south side of the lawn, facing the library steps.',
  },
  {
    name: 'Taco Mobile', cuisine: 'Mexican', venue: 'Matador Square',
    hours: '11:30 AM – 3 PM', serving: true,
    pickup: 'Look for the truck beside the picnic tables at the east end of the square.',
  },
  {
    name: 'Soup Stop', cuisine: 'Soup & sandwiches', venue: 'University Student Union',
    hours: '3 PM – 6 PM', serving: false,
    pickup: 'Meet the truck by the entrance to the Plaza del Sol courtyard.',
  },
  {
    name: 'The Coffee Cart', cuisine: 'Coffee & pastries', venue: 'Sierra Quad',
    hours: '4 PM – 7 PM', serving: false,
    pickup: 'The cart will be on the paved path next to Sierra Hall.',
  },
];

export function filterStops(stops: typeof sampleStops, query: string, servingOnly: boolean) {
  const term = query.trim().toLowerCase();
  return stops.filter(stop =>
    (!servingOnly || stop.serving) &&
    [stop.name, stop.cuisine, stop.venue].some(field => field.toLowerCase().includes(term))
  );
}
