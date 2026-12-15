const helper = require('@iobroker/vis-2-widgets-testing');
const adapterName = require('../package.json').name.split('.').pop();

// End-to-end test: installs js-controller, web and vis-2, loads the widget set into the vis-2 editor
// and adds every widget once. Fails if vis-2 refuses to load the set (e.g. wrong react version).

let browser;
let page;

describe(adapterName, () => {
    before(async function () {
        this.timeout(300000); // installation of js-controller, web and vis-2 takes a while

        await helper.startIoBroker({ widgetsSetName: adapterName });

        const result = await helper.startBrowser(true); // headless
        browser = result.browser;
        page = result.page;

        await helper.createProject(page);

        await helper.palette.openWidgetSet(page, adapterName);
        await helper.screenshot(page, '02_widgets_opened');
    });

    it('Check all widgets', async function () {
        this.timeout(60000);
        const widgets = await helper.palette.getListOfWidgets(page, adapterName);
        if (!widgets.length) {
            throw new Error(`No widgets of "${adapterName}" found in the palette`);
        }
        for (const widgetName of widgets) {
            const wid = await helper.palette.addWidget(page, widgetName);
            await helper.screenshot(page, `10_${widgetName}`);
            await helper.view.deleteWidget(page, wid);
        }
    });

    after(async function () {
        this.timeout(30000);
        if (browser) {
            await helper.stopBrowser(browser);
        }
        await helper.stopIoBroker();
    });
});
