package com.startupbridge.review;
import java.io.*;
import java.util.*;
import javax.imageio.ImageIO;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.text.PDFTextStripper;
import static com.startupbridge.review.Evolution.*;

/** Bounded processing. Every page is submitted visually, with the text extract; never silently drop a page. */
final class AssessmentPdf {
    record Document(String text,List<String> images,int pages){}
    static Document read(byte[] bytes,boolean visual){
        check(bytes.length>0&&bytes.length<=5242880,"Upload a PDF up to 5 MB.");
        check(bytes.length>=5&&new String(bytes,0,5,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-"),"Upload a valid PDF.");
        try(var doc=PDDocument.load(new ByteArrayInputStream(bytes),org.apache.pdfbox.io.MemoryUsageSetting.setupMixed(16*1024*1024L))){
            int pages=doc.getNumberOfPages();check(pages>0&&pages<=30&&!doc.isEncrypted(),"Use an unencrypted PDF with 1–30 pages.");
            String text=new PDFTextStripper().getText(doc).strip();check(text.length()<=12000,"PDF text exceeds 12,000 characters. Submit a concise evidence PDF.");
            var images=new ArrayList<String>();long size=0;var renderer=new PDFRenderer(doc);
            if(visual)for(int i=0;i<pages;i++){
                var box=doc.getPage(i).getCropBox();float width=box.getWidth(),height=box.getHeight();check(width>0&&height>0&&Float.isFinite(width)&&Float.isFinite(height),"Invalid PDF page dimensions.");
                float scale=Math.min(1.5f,Math.min(1400f/width,1400f/height));
                var image=renderer.renderImage(i,scale,ImageType.RGB);
                try(var stream=new ByteArrayOutputStream()){check(ImageIO.write(image,"jpeg",stream),"PDF page could not be rendered.");size+=stream.size();check(size<=8*1024*1024L,"Rendered PDF exceeds visual processing limit. Split or simplify the evidence.");images.add("data:image/jpeg;base64,"+Base64.getEncoder().encodeToString(stream.toByteArray()));}finally{image.flush();}
            }
            return new Document(text.isBlank()?"[Image-only PDF: visual review required]":text,images,pages);
        }catch(IOException e){throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Unreadable, damaged or password-protected PDF.");}
    }
}
