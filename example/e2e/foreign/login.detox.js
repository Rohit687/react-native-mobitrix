describe('Login', () => {
  it('signs in with email and password', async () => {
    await device.launchApp();
    await element(by.id('splash-continue')).tap();
    await element(by.id('onboarding-skip')).tap();
    await element(by.id('login-email')).typeText('demo@mobitrix.app');
    await element(by.id('login-password')).typeText('Password123!');
    await element(by.id('login-submit')).tap();
    await expect(element(by.id('home-screen'))).toBeVisible();
  });
});
