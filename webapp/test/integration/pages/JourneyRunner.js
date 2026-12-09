sap.ui.define([
    "sap/fe/test/JourneyRunner",
	"zsdtaxinvoicev4/test/integration/pages/ZC_TAX_INVOICEList.gen",
	"zsdtaxinvoicev4/test/integration/pages/ZC_TAX_INVOICEObjectPage.gen"
], function (JourneyRunner, ZC_TAX_INVOICEListGenerated, ZC_TAX_INVOICEObjectPageGenerated) {
    'use strict';

    const runner = new JourneyRunner({
        launchUrl: sap.ui.require.toUrl('zsdtaxinvoicev4') + '/test/flp.html#app-preview',
        pages: {
			onTheZC_TAX_INVOICEListGenerated: ZC_TAX_INVOICEListGenerated,
			onTheZC_TAX_INVOICEObjectPageGenerated: ZC_TAX_INVOICEObjectPageGenerated
        },
        async: true
    });

    return runner;
});

