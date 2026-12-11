// Removed from __tests__/screensFlows.test.tsx in D-190; restore together with the screen.
describe('persona', () => {
  test('too little data: an honest empty state with a way to add', async () => {
    await seed();
    open('/persona');
    await screen.findByTestId('persona.empty');
    expect(screen.getByTestId('persona.add')).toBeTruthy();
  });

  test('with enough history: a name, traits and their basis', async () => {
    const days: [string, number, number, number][] = [];
    for (const m of [9, 10, 11]) for (const d of [2, 5, 9, 12, 16, 19, 23, 26]) days.push([d % 2 ? 'food' : 'transport', 4 + (d % 5), m, d]);
    await seed({ expenses: days });
    open('/persona');
    await screen.findByTestId('persona');
    await waitFor(() => expect(screen.queryByTestId('persona.empty')).toBeNull());
    expect(screen.getByTestId('persona.name')).toBeTruthy();
    // What the name is based on now sits on the guide page, one tap from the header (D-116).
    press('header.guide');
    expect(await screen.findByTestId('guide.persona')).toBeTruthy();
  });
});
