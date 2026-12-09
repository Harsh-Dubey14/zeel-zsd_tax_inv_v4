/* global Promise */
sap.ui.define([
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "../../thirdparty/pdf-lib.min"
], function (MessageToast, MessageBox, PDFLib) {
    "use strict";

    async function fetchPdf(oContext) {
        var sBillingDocument = oContext.getProperty("BillingDocument");
        var oUrl = new URL(oContext.getModel().getServiceUrl(), document.baseURI);
        oUrl.pathname = oUrl.pathname.replace(/\/$/, "") + oContext.getPath() + "/PdfContent";

        var oResponse = await fetch(oUrl, {
            credentials: "same-origin",
            headers: { Accept: "application/pdf" }
        });

        if (!oResponse.ok) {
            throw new Error("Could not fetch PDF for Billing Document " +
                sBillingDocument + " (HTTP " + oResponse.status + ").");
        }

        var oPdf = await oResponse.blob();
        if (await oPdf.slice(0, 5).text() !== "%PDF-") {
            throw new Error("Invalid PDF response for Billing Document " + sBillingDocument + ".");
        }

        return oPdf;
    }

    async function mergePdfs(aPdfs) {
        // The bundled UMD build exposes a global when loaded as a script.
        var oPdfDocument = (PDFLib || window.PDFLib).PDFDocument;
        var oMergedPdf = await oPdfDocument.create();
        for (var oPdf of aPdfs) {
            var oSource = await oPdfDocument.load(await oPdf.arrayBuffer());
            var aPages = await oMergedPdf.copyPages(oSource, oSource.getPageIndices());
            aPages.forEach(function (oPage) {
                oMergedPdf.addPage(oPage);
            });
        }

        return new Blob([await oMergedPdf.save()], { type: "application/pdf" });
    }

    return {
        preview: async function (oContext, aSelectedContexts) {
            if (!aSelectedContexts || !aSelectedContexts.length) {
                MessageToast.show("Please select at least one Billing Document.");
                return;
            }

            // Open during the click so the browser grants popup access.
            var oPreview = window.open("", "_blank");
            if (!oPreview) {
                MessageBox.error("Allow popups for this app to open the PDF preview.");
                return;
            }

            oPreview.opener = null;
            oPreview.document.title = "Preparing Tax Invoice";
            oPreview.document.body.textContent = "Preparing PDF preview…";

            var sBlobUrl;
            try {
                await Promise.all(aSelectedContexts.map(function (oSelectedContext) {
                    return oSelectedContext.requestSideEffects([
                        { $PropertyPath: "PdfStatus" },
                        { $PropertyPath: "PdfMessage" },
                        { $PropertyPath: "PdfCriticality" },
                        { $PropertyPath: "CompletedAt" },
                        { $PropertyPath: "FileName" },
                        { $PropertyPath: "MimeType" }
                    ]);
                }));

                if (oPreview.closed) {
                    return;
                }

                var aUnavailable = aSelectedContexts.filter(function (oSelectedContext) {
                    return oSelectedContext.getProperty("PdfStatus") !== "SUCCESS";
                });
                if (aUnavailable.length) {
                    oPreview.close();
                    MessageBox.warning("PDF generation is still pending or failed for Billing Document " +
                        aUnavailable.map(function (oSelectedContext) {
                            return oSelectedContext.getProperty("BillingDocument");
                        }).join(", ") + ".");
                    return;
                }

                var aPdfs = await Promise.all(aSelectedContexts.map(fetchPdf));
                var oPdf = aPdfs.length === 1
                    ? new Blob(aPdfs, { type: "application/pdf" })
                    : await mergePdfs(aPdfs);

                if (oPreview.closed) {
                    return;
                }

                sBlobUrl = URL.createObjectURL(oPdf);
                oPreview.location.replace(sBlobUrl);
                var iCleanup = window.setInterval(function () {
                    if (oPreview.closed) {
                        URL.revokeObjectURL(sBlobUrl);
                        window.clearInterval(iCleanup);
                    }
                }, 1000);
            } catch (oError) {
                if (sBlobUrl) {
                    URL.revokeObjectURL(sBlobUrl);
                }
                if (!oPreview.closed) {
                    oPreview.close();
                }
                MessageBox.error("Unable to preview Tax Invoice. " + oError.message);
            }
        }
    };
});