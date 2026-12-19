package com.startupbridge.review;
public final class StudentTextMarksFixtures {
    static void require(boolean ok){if(!ok)throw new AssertionError("Unexpected student text mark");}
    public static void main(String[] args){
        for(int total=0;total<=100;total++){
            int remaining=total,actual=0;
            for(int i=0;i<5;i++){int relevance=Math.min(5,remaining);for(int j=0;j<4;j++){int mark=Math.min(5,remaining);remaining-=mark;actual+=StudentTextMarks.points(j,i,mark,relevance,"research");}}
            require(actual==total);require(ReadinessScoring.qualifies(actual,false,0)==(actual>=80));require(!ReadinessScoring.qualifies(actual,true,0));require(!ReadinessScoring.qualifies(actual,false,3));
        }
        for(String type:new String[]{"projection","synthetic","invented","missing"}){require(StudentTextMarks.points(0,0,5,5,type)==5);require(StudentTextMarks.points(1,0,4,5,type)==4);require(StudentTextMarks.points(2,0,5,5,type)==0);require(StudentTextMarks.points(3,0,5,5,type)==0);}
        require(StudentTextMarks.points(2,2,5,5,"executed simulation")==5);require(StudentTextMarks.points(3,4,5,5,"financial model")==5);require(StudentTextMarks.points(3,0,3,5,"mixed")==3);
        try{StudentTextMarks.points(0,0,6,5,"research");throw new AssertionError("Invalid mark accepted");}catch(IllegalArgumentException expected){}
        System.out.println("PASS student text mark rules, all 101 totals, 80-point gate, genuine results, simulation/model/mixed credit and invalid marks (fixtures).");
    }
}
