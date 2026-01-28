import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { invoiceTemplate, receiptTemplate, reportTemplate } from './templates.ts'

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// iLovePDF API credentials - can be set via environment variable or use default
const ILOVEPDF_PUBLIC_KEY = Deno.env.get('ILOVEPDF_PUBLIC_KEY') || 'project_public_edb9b3293063f56acc2d753049ba535b_4049Ddb5aa721cbb340e3bdc2a5b0a0e4bcc5'
const ILOVEPDF_SECRET_KEY = Deno.env.get('ILOVEPDF_SECRET_KEY') || 'secret_key_0ca0c3ed0f4de2871026fef2c4437b28_rufBVf015b4879790645a275bafd812c4d658'

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders })
    }

    // Declare html outside try block so it can be accessed in catch
    let html = '';
    
    try {
        const body = await req.json()
        const { type, data, filename } = body

        if (!type || !data) {
            throw new Error('Missing required fields: type and data are required')
        }

        console.log('=== PDF Generation Request ===')
        console.log('Type:', type)
        console.log('Filename:', filename || 'not provided')
        console.log('Data keys:', Object.keys(data || {}))
        console.log('Data sample:', JSON.stringify(data).substring(0, 500))

        // Generate HTML from template
        try {
            if (type === 'receipt') {
                html = receiptTemplate(data);
            } else if (type === 'report') {
                console.log('Generating report template with data keys:', Object.keys(data || {}));
                html = reportTemplate(data);
            } else {
                html = invoiceTemplate(data);
            }
            console.log('HTML generated successfully, length:', html.length);
            
            // Validate HTML is not empty
            if (!html || html.length === 0) {
                throw new Error('Generated HTML is empty');
            }
            
            // Log first and last 500 chars of HTML for debugging
            console.log('HTML preview (first 500 chars):', html.substring(0, 500));
            console.log('HTML preview (last 500 chars):', html.substring(Math.max(0, html.length - 500)));
        } catch (templateError: any) {
            console.error('Error generating template:', templateError);
            console.error('Template error stack:', templateError?.stack);
            throw new Error(`Template generation failed: ${templateError.message || 'Unknown error'}`);
        }

        // Step 0: Get JWT token from iLovePDF authentication server
        // Based on official iLovePDF API documentation: https://www.iloveapi.com/docs/api-reference
        console.log('Step 0: Getting JWT token from iLovePDF auth server...')
        let authToken;
        
        try {
            const authResponse = await fetch('https://api.ilovepdf.com/v1/auth', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    public_key: ILOVEPDF_PUBLIC_KEY
                })
            });

            const authText = await authResponse.text();
            console.log('Auth response status:', authResponse.status);
            console.log('Auth response preview:', authText.substring(0, 500));

            if (!authResponse.ok) {
                console.error('Auth failed, response:', authText);
                throw new Error(`Authentication failed: ${authResponse.status} - ${authText.substring(0, 200)}`);
            }

            try {
                const authData = JSON.parse(authText);
                authToken = authData?.token;
                
                if (!authToken) {
                    throw new Error('Token not found in auth response');
                }
                
                console.log('JWT token obtained successfully');
            } catch (parseError: any) {
                console.error('Error parsing auth response:', parseError);
                throw new Error(`Failed to parse auth response: ${parseError.message}`);
            }
        } catch (authError: any) {
            console.error('Authentication error:', authError);
            throw new Error(`iLovePDF authentication failed: ${authError.message || 'Unknown error'}`);
        }

        // Step 1: Start task with iLovePDF API
        // Endpoint format: /v1/start/{tool}/{region}
        // For htmlpdf tool, region can be: eu, us, fr, de, etc.
        console.log('Step 1: Starting iLovePDF task...')
        let startResponse;
        let startText;
        let startData;
        let taskId;
        let serverUrl;
        
        try {
            // Try different regions for the htmlpdf tool
            const regions = ['eu', 'us', 'fr', 'de'];
            let lastError: any = null;
            
            for (const region of regions) {
                try {
                    const startUrl = `https://api.ilovepdf.com/v1/start/htmlpdf/${region}`;
                    console.log('Trying endpoint:', startUrl);
                    
                    startResponse = await fetch(startUrl, {
                        method: 'GET',
                        headers: {
                            'Authorization': `Bearer ${authToken}`,
                            'Content-Type': 'application/json'
                        }
                    })

                    startText = await startResponse.text()
                    console.log(`Endpoint ${startUrl} response status:`, startResponse.status)
                    console.log('Response preview:', startText.substring(0, 500))

                    if (startResponse.ok) {
                        try {
                            startData = JSON.parse(startText);
                            taskId = startData?.task;
                            serverUrl = startData?.server;
                            
                            if (taskId && serverUrl) {
                                console.log('iLovePDF task started successfully:', { taskId, serverUrl, region });
                                break; // Success, exit loop
                            } else {
                                console.log('Response parsed but missing task or server:', startData);
                            }
                        } catch (parseError: any) {
                            console.error('Error parsing response:', parseError);
                            console.error('Raw response:', startText.substring(0, 1000));
                        }
                    } else {
                        lastError = new Error(`Failed with status ${startResponse.status}: ${startText.substring(0, 500)}`);
                        // Continue to next region
                        continue;
                    }
                } catch (fetchError: any) {
                    lastError = fetchError;
                    console.error(`Endpoint for region ${region} failed:`, fetchError.message);
                    continue;
                }
            }
            
            if (!taskId || !serverUrl) {
                const errorMsg = lastError 
                    ? `All regions failed. Last error: ${lastError.message}` 
                    : 'Failed to get task and server from any region';
                console.error('iLovePDF start error:', errorMsg);
                throw new Error(errorMsg);
            }
            
        } catch (startError: any) {
            console.error('Error starting iLovePDF task:', startError);
            throw new Error(`iLovePDF start failed: ${startError.message || 'Unknown error'}`);
        }

        // Step 2: Upload HTML content
        // For htmlpdf tool, we need to send the HTML content properly encoded
        console.log('Step 2: Uploading HTML content...');
        console.log('HTML length:', html.length);
        console.log('HTML preview (first 200 chars):', html.substring(0, 200));
        let uploadResponse;
        let uploadText;
        let uploadSuccessful = false;
        
        try {
            // Method 1: Try with html_string parameter first (most direct for htmlpdf tool)
            console.log('Trying method 1: html_string parameter (specific to htmlpdf)');
            
            uploadResponse = await fetch(`https://${serverUrl}/v1/upload`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    task: taskId,
                    html_string: html
                })
            });

            uploadText = await uploadResponse.text();
            console.log('Upload response status (method 1 - html_string):', uploadResponse.status);
            console.log('Upload response preview:', uploadText.substring(0, 500));

            if (uploadResponse.ok) {
                uploadSuccessful = true;
                console.log('Upload successful with method 1 (html_string)');
            } else {
                // Method 2: Convert HTML to base64 using proper UTF-8 encoding
                console.log('Method 1 failed, trying method 2: base64 encoded file');
                
                // Encode HTML string to UTF-8 bytes, then to base64 (using chunking for large files)
                const encoder = new TextEncoder();
                const htmlUtf8 = encoder.encode(html);
                console.log('HTML UTF-8 bytes length:', htmlUtf8.length);
                
                // Convert to base64 in chunks to avoid stack overflow
                let binaryString = '';
                const chunkSize = 8192;
                for (let i = 0; i < htmlUtf8.length; i += chunkSize) {
                    const chunk = htmlUtf8.slice(i, Math.min(i + chunkSize, htmlUtf8.length));
                    const chunkArray = Array.from(chunk);
                    if (chunkArray.length > 0) {
                        binaryString += String.fromCharCode.apply(null, chunkArray as any);
                    }
                }
                
                // Validate binaryString is not empty
                if (!binaryString || binaryString.length === 0) {
                    throw new Error('Failed to encode HTML to binary string - result is empty');
                }
                
                const htmlBase64 = btoa(binaryString);
                
                console.log('HTML base64 encoded, length:', htmlBase64.length);
                console.log('Base64 preview (first 100 chars):', htmlBase64.length > 0 ? htmlBase64.substring(0, 100) : 'EMPTY!');
                
                if (!htmlBase64 || htmlBase64.length === 0) {
                    throw new Error('Base64 encoding resulted in empty string');
                }
                
                uploadResponse = await fetch(`https://${serverUrl}/v1/upload`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${authToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        task: taskId,
                        file: htmlBase64,
                        name: 'document.html'
                    })
                });

                uploadText = await uploadResponse.text();
                console.log('Upload response status (method 2 - base64 file):', uploadResponse.status);
                console.log('Upload response preview:', uploadText.substring(0, 500));

                if (uploadResponse.ok) {
                    uploadSuccessful = true;
                    console.log('Upload successful with method 2 (base64 file)');
                }
            }

            // Log final upload status
            if (!uploadSuccessful) {
                console.log('All upload methods failed, will try sending HTML directly in process step');
            } else {
                console.log('HTML uploaded successfully');
            }
        } catch (uploadError: any) {
            console.error('Error uploading HTML:', uploadError);
            console.log('Will try sending HTML directly in process step as fallback');
            // Don't throw error yet, try sending HTML in process step
            uploadSuccessful = false;
        }

        // Step 3: Process the HTML to PDF
        // For htmlpdf tool, if upload failed, we MUST send HTML in process step
        console.log('Step 3: Processing HTML to PDF...');
        let processResponse;
        let processText;
        let processData;
        let processSuccessful = false;
        
        try {
            // Build process body with standard parameters
            let processBody: any = {
                task: taskId,
                pagesize: 'A4',
                margin: '10',
                single_page: false
            };

            // If upload failed, we MUST include HTML in process step for htmlpdf tool
            if (!uploadSuccessful) {
                console.log('Upload failed - sending HTML directly in process step (htmlpdf requirement)');
                processBody.html_string = html;
                console.log('Added html_string to process body, HTML length:', html.length);
                console.log('HTML preview (first 300 chars):', html.substring(0, 300));
            }

            processResponse = await fetch(`https://${serverUrl}/v1/process`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(processBody)
            });

            processText = await processResponse.text();
            console.log('Process response status:', processResponse.status);
            console.log('Process response preview:', processText.substring(0, 500));

            if (processResponse.ok) {
                processSuccessful = true;
                console.log('Process successful');
            } else {
                const errorMsg = `Failed to process PDF (${processResponse.status}): ${processText.substring(0, 500)}`;
                console.error('Process error:', errorMsg);
                throw new Error(errorMsg);
            }

            try {
                processData = JSON.parse(processText);
            } catch (parseError: any) {
                console.error('Error parsing process response:', parseError);
                console.error('Raw response:', processText.substring(0, 1000));
                throw new Error(`Invalid JSON response from iLovePDF process: ${parseError.message}`);
            }
            
            console.log('PDF processed successfully');
        } catch (processError: any) {
            console.error('Error processing PDF:', processError);
            throw new Error(`PDF processing failed: ${processError.message || 'Unknown error'}`);
        }

        // Step 4: Download the PDF
        console.log('Step 4: Downloading PDF...');
        const downloadUrl = processData?.download_url || `https://${serverUrl}/v1/download/${taskId}`;
        console.log('Download URL:', downloadUrl);

        let downloadResponse;
        
        try {
            downloadResponse = await fetch(downloadUrl, {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            });

            console.log('Download response status:', downloadResponse.status);

            if (!downloadResponse.ok) {
                const errorText = await downloadResponse.text();
                const errorMsg = `Failed to download PDF (${downloadResponse.status}): ${errorText.substring(0, 500)}`;
                console.error('Download error:', errorMsg);
                throw new Error(errorMsg);
            }

            console.log('PDF download started successfully');
        } catch (downloadError: any) {
            console.error('Error downloading PDF:', downloadError);
            throw new Error(`PDF download failed: ${downloadError.message || 'Unknown error'}`);
        }

        // Convert PDF to base64 (handle large files safely)
        const pdfBuffer = await downloadResponse.arrayBuffer()
        const pdfBytes = new Uint8Array(pdfBuffer)
        
        console.log('PDF downloaded, size:', pdfBytes.length, 'bytes')
        
        // Use Deno's built-in base64 encoding for better performance
        // Convert Uint8Array to base64 using btoa with chunking for large files
        let binaryString = '';
        const chunkSize = 8192; // Process in chunks to avoid stack overflow
        
        try {
            for (let i = 0; i < pdfBytes.length; i += chunkSize) {
                const end = Math.min(i + chunkSize, pdfBytes.length);
                const chunk = pdfBytes.slice(i, end);
                // Convert chunk to string safely
                const chunkArray = Array.from(chunk);
                if (chunkArray.length > 0) {
                    binaryString += String.fromCharCode.apply(null, chunkArray as any);
                }
                // Log progress for large files
                if (i % (chunkSize * 10) === 0) {
                    console.log(`Converting to base64: ${Math.round((i / pdfBytes.length) * 100)}%`);
                }
            }
            
            console.log('Converting binary string to base64...');
            const base64Pdf = btoa(binaryString);
            console.log('Base64 conversion completed, length:', base64Pdf.length);
            
            console.log('PDF generated successfully, size:', pdfBytes.length, 'bytes');
            console.log('Base64 length:', base64Pdf.length);

            return new Response(
                JSON.stringify({
                    success: true,
                    pdf: base64Pdf,
                    filename: filename || 'document.pdf'
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        } catch (base64Error: any) {
            console.error('Error converting to base64:', base64Error);
            throw new Error(`Base64 conversion failed: ${base64Error.message}`);
        }

    } catch (error: any) {
        console.error('=== PDF Generation Error ===')
        console.error('Error type:', typeof error)
        console.error('Error message:', error?.message || 'Unknown error')
        console.error('Error stack:', error?.stack || 'No stack trace')
        console.error('Full error:', JSON.stringify(error, Object.getOwnPropertyNames(error)).substring(0, 1000))
        
        const errorMessage = error?.message || error?.toString() || 'Erro desconhecido ao gerar PDF'
        
        // Check if error is related to iLovePDF API - return HTML fallback
        const isILovePDFError = errorMessage.includes('404') || 
                                errorMessage.includes('iLovePDF') || 
                                errorMessage.includes('upload') ||
                                errorMessage.includes('UploadError') ||
                                errorMessage.includes('0 bytes')
        
        if (isILovePDFError && html && html.length > 0) {
            console.log('iLovePDF API failed, but HTML was generated. Returning HTML as fallback.')
            // Return HTML directly so user can at least see the report
            return new Response(
                JSON.stringify({ 
                    success: false, 
                    error: 'API do iLovePDF não disponível. Retornando HTML como alternativa.',
                    details: errorMessage,
                    fallback_html: html,
                    html_available: true
                }),
                { 
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
                    status: 200  // Return 200 so frontend can handle HTML fallback
                }
            )
        }
        
        // Return error with fallback HTML if available
        return new Response(
            JSON.stringify({ 
                success: false, 
                error: errorMessage,
                details: error?.stack ? error.stack.substring(0, 500) : undefined,
                fallback_html: (html && html.length > 0) ? html : undefined
            }),
            { 
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
                status: 500 
            }
        )
    }
})
