package com.startupbridge.review;

/** Server-owned mark boundaries for the student text rubric. */
final class StudentTextMarks {
    private StudentTextMarks(){}
    static int points(int criterion,int category,int requested,int relevance,String evidenceType){
        if(criterion<0||criterion>3||category<0||category>4||requested<0||requested>5||relevance<0||relevance>5||!ReadinessScoring.TYPES.contains(evidenceType))throw new IllegalArgumentException("Invalid mark");
        return criterion>=2&&(ReadinessScoring.unsupported(evidenceType,category)||relevance==0)?0:requested;
    }
}
